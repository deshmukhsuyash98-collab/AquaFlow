const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { Op } = require('sequelize');
const sequelize = require('../config/db');
const {
  User,
  Apartment,
  Household,
  Colony,
  Building,
  Notification,
  Invitation,
  RefreshToken,
  UserDocument,
  WaterUsageLog,
  Bill,
  WaterUsageAuditLog
} = require('../models');
const emailService = require('../services/emailService');

// Helper to sync user to household
async function syncUserToHousehold(user) {
  if (user.colonyName && user.houseNumber) {
    let apartment = await Apartment.findOne({ where: { name: user.colonyName } });
    if (!apartment) {
      apartment = await Apartment.create({
        name: user.colonyName,
        address: 'Colony Address'
      });
    }

    const existingHousehold = await Household.findOne({ where: { houseNumber: user.houseNumber } });
    if (!existingHousehold) {
      await Household.create({
        houseNumber: user.houseNumber,
        block: user.apartmentBlock || 'Unassigned',
        flatSizeSqft: 1000.0,
        occupancy: 1,
        apartmentId: apartment.id
      });
    }
  }
}

// 1. GET: Retrieve users & seeded residents
exports.getUsers = async (req, res) => {
  try {
    const { callerRole, callerBlock, callerUsername, roleFilter, blockFilter } = req.query;
    const effectiveRole = (callerRole || (req.user && req.user.role) || 'ROLE_ADMIN').toUpperCase();
    const residentRoles = ['ROLE_RESIDENT', 'ROLE_HOUSEHOLD_USER', 'ROLE_USER', 'USER', 'RESIDENT'];

    if (effectiveRole === 'ROLE_COMMUNITY_ADMIN') {
      const targetBlock = (callerBlock || '').trim();

      let activeBlock = targetBlock;
      if (!activeBlock && (callerUsername || (req.user && req.user.username))) {
        const uName = callerUsername || (req.user && req.user.username);
        const adminUser = await User.findOne({ where: { username: uName } });
        if (adminUser) activeBlock = adminUser.apartmentBlock;
      }

      const whereClause = {
        role: { [Op.in]: residentRoles },
        [Op.or]: [
          { status: null },
          { status: '' },
          { status: 'APPROVED' },
          { status: 'REGISTERED' }
        ]
      };

      if (activeBlock) {
        whereClause[Op.and] = [
          sequelize.where(
            sequelize.fn('LOWER', sequelize.col('apartmentBlock')),
            activeBlock.toLowerCase()
          )
        ];
      }

      const registeredUsers = await User.findAll({
        where: whereClause,
        order: [['id', 'DESC']]
      });

      // Also retrieve seeded residents from Invitation whitelist
      const invConditions = [];
      if (activeBlock) {
        invConditions.push(
          sequelize.where(
            sequelize.fn('LOWER', sequelize.col('apartment_block')),
            activeBlock.toLowerCase()
          )
        );
      }
      if (callerUsername) {
        invConditions.push(
          sequelize.where(
            sequelize.fn('LOWER', sequelize.col('invited_by')),
            callerUsername.toLowerCase()
          )
        );
      }
      const invWhere = invConditions.length > 0 ? { [Op.or]: invConditions } : {};

      const seededInvitations = await Invitation.findAll({
        where: invWhere,
        order: [['id', 'DESC']]
      });

      const registeredEmails = new Set(
        registeredUsers.map(u => (u.email || '').trim().toLowerCase())
      );

      // Seeded items that haven't registered yet
      const pendingSeeded = seededInvitations
        .filter(inv => inv.status !== 'REGISTERED' && !registeredEmails.has((inv.email || '').trim().toLowerCase()))
        .map(inv => ({
          id: `inv_${inv.id}`,
          invitationId: inv.id,
          username: '—',
          fullName: inv.fullName || 'Seeded Resident',
          email: inv.email,
          houseNumber: inv.houseNumber || '—',
          apartmentBlock: inv.apartmentBlock || activeBlock || '—',
          colonyName: inv.colonyName || '—',
          meterId: inv.meterId || '—',
          mobileNumber: '—',
          whatsAppNumber: '—',
          gender: '—',
          role: 'ROLE_USER',
          status: 'SEEDED_PENDING',
          isSeededOnly: true,
          invitedBy: inv.invitedBy || 'Community Admin',
          expiryDate: inv.expiryDate
        }));

      const registeredList = registeredUsers.map(u => {
        const uJson = u.toJSON();
        uJson.isRegistered = true;
        uJson.status = 'REGISTERED';
        return uJson;
      });

      // Community Admin only sees residents and seeded residents (NO Community Admin names)
      return res.json([...registeredList, ...pendingSeeded]);
    } else if (['ROLE_ADMIN', 'ADMIN'].includes(effectiveRole)) {
      // Super Admin:
      const whereClause = {
        [Op.or]: [
          { status: null },
          { status: '' },
          { status: 'APPROVED' },
          { status: 'REGISTERED' }
        ]
      };

      if (roleFilter && roleFilter.trim()) {
        whereClause.role = roleFilter.trim();
      }
      if (blockFilter && blockFilter.trim()) {
        whereClause.apartmentBlock = blockFilter.trim();
      }

      const users = await User.findAll({ where: whereClause, order: [['id', 'ASC']] });
      const userList = users.map(u => u.toJSON());

      // Fetch seeded invitations for Super Admin
      const invWhere = {};
      if (blockFilter && blockFilter.trim()) {
        invWhere.apartmentBlock = blockFilter.trim();
      }
      const allInvitations = await Invitation.findAll({ where: invWhere, order: [['id', 'DESC']] });
      const registeredEmails = new Set(userList.map(u => (u.email || '').trim().toLowerCase()));

      const pendingSeeded = allInvitations
        .filter(inv => inv.status !== 'REGISTERED' && !registeredEmails.has((inv.email || '').trim().toLowerCase()))
        .map(inv => ({
          id: `inv_${inv.id}`,
          invitationId: inv.id,
          username: '—',
          fullName: inv.fullName || 'Seeded Resident',
          email: inv.email,
          houseNumber: inv.houseNumber || '—',
          apartmentBlock: inv.apartmentBlock || '—',
          colonyName: inv.colonyName || '—',
          meterId: inv.meterId || '—',
          mobileNumber: '—',
          whatsAppNumber: '—',
          gender: '—',
          role: 'ROLE_USER',
          status: 'SEEDED_PENDING',
          isSeededOnly: true,
          invitedBy: inv.invitedBy || 'Community Admin',
          expiryDate: inv.expiryDate
        }));

      return res.json([...userList, ...pendingSeeded]);
    } else {
      const users = await User.findAll({
        where: { role: { [Op.in]: residentRoles } }
      });
      return res.json(users);
    }
  } catch (err) {
    console.error('Error in getUsers:', err);
    res.status(500).json({ error: err.message });
  }
};

// 2. POST: Create user (Super Admin can directly create Community Admin)
exports.createUser = async (req, res) => {
  try {
    const { callerRole, callerBlock } = req.query;
    const {
      username,
      email,
      password,
      role,
      houseNumber,
      colonyName,
      apartmentBlock,
      fullName,
      mobileNumber,
      whatsAppNumber,
      gender,
      waterRatePerLiter
    } = req.body;

    if (!email || !email.includes('@')) {
      return res.status(400).send("Error: Email must contain '@' and be a valid address.");
    }

    const cleanUsername = (username || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    const existingU = await User.findOne({ where: { username: { [Op.like]: cleanUsername } } });
    if (existingU) return res.status(400).send("Error: Username is already taken!");

    const existingE = await User.findOne({ where: { email: { [Op.like]: cleanEmail } } });
    if (existingE) return res.status(400).send("Error: Email is already in use!");

    const cleanPassword = (password && password.trim()) ? password.trim() : 'Password123!';
    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    const targetRole = (role || 'RESIDENT').toUpperCase();
    const isCommunityAdmin = ['COMMUNITY_ADMIN', 'ROLE_COMMUNITY_ADMIN'].includes(targetRole);
    const assignedRole = isCommunityAdmin ? 'ROLE_COMMUNITY_ADMIN' : (targetRole.startsWith('ROLE_') ? targetRole : `ROLE_${targetRole}`);

    // If Super Admin adds a Community Admin, ensure Colony and Building exist
    if (isCommunityAdmin && colonyName) {
      const [col] = await Colony.findOrCreate({
        where: { colonyName: colonyName.trim() },
        defaults: { colonyName: colonyName.trim(), address: `${colonyName.trim()} Area` }
      });
      if (apartmentBlock) {
        await Building.findOrCreate({
          where: { buildingName: apartmentBlock.trim(), colonyId: col.id },
          defaults: { buildingName: apartmentBlock.trim(), colonyId: col.id }
        });
      }
    }

    const user = await User.create({
      username: cleanUsername,
      email: cleanEmail,
      password: hashedPassword,
      initialPassword: cleanPassword,
      role: assignedRole,
      houseNumber: houseNumber || (isCommunityAdmin ? 'ADMIN' : null),
      colonyName: colonyName || null,
      apartmentBlock: apartmentBlock || callerBlock || null,
      fullName: fullName || cleanUsername,
      mobileNumber: mobileNumber || '9876543210',
      whatsAppNumber: whatsAppNumber || mobileNumber || '9876543210',
      gender: gender || 'Male',
      waterRatePerLiter: waterRatePerLiter || null,
      status: 'APPROVED',
      verificationStatus: 'APPROVED'
    });

    await syncUserToHousehold(user);

    res.json(user);
  } catch (err) {
    console.error('Error in createUser:', err);
    res.status(500).json({ error: err.message });
  }
};

// 3. PUT: Update user
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) return res.status(404).send(`User not found with id: ${id}`);

    const {
      email,
      fullName,
      mobileNumber,
      whatsAppNumber,
      gender,
      houseNumber,
      colonyName,
      apartmentBlock,
      waterRatePerLiter,
      monthlyLimitLiters,
      excessRatePerLiter,
      lateFeePerMonth,
      gracePeriodDays,
      role,
      password
    } = req.body;

    if (password && password.trim()) {
      user.password = await bcrypt.hash(password.trim(), 10);
      user.initialPassword = password.trim();
    }

    if (email) user.email = email.trim().toLowerCase();
    if (fullName) user.fullName = fullName;
    if (mobileNumber) user.mobileNumber = mobileNumber;
    if (whatsAppNumber) user.whatsAppNumber = whatsAppNumber;
    if (gender) user.gender = gender;
    if (houseNumber) user.houseNumber = houseNumber;
    if (colonyName) user.colonyName = colonyName;
    if (apartmentBlock) user.apartmentBlock = apartmentBlock;
    if (waterRatePerLiter !== undefined) user.waterRatePerLiter = waterRatePerLiter;
    if (monthlyLimitLiters !== undefined) user.monthlyLimitLiters = monthlyLimitLiters;
    if (excessRatePerLiter !== undefined) user.excessRatePerLiter = excessRatePerLiter;
    if (lateFeePerMonth !== undefined) user.lateFeePerMonth = lateFeePerMonth;
    if (gracePeriodDays !== undefined) user.gracePeriodDays = gracePeriodDays;
    if (role) {
      const targetRole = role.trim().toUpperCase();
      user.role = ['COMMUNITY_ADMIN', 'ROLE_COMMUNITY_ADMIN'].includes(targetRole)
        ? 'ROLE_COMMUNITY_ADMIN'
        : (targetRole.startsWith('ROLE_') ? targetRole : `ROLE_${targetRole}`);
    }

    await user.save();
    await syncUserToHousehold(user);

    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 4. DELETE: Delete user or remove seeded resident from whitelist
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (String(id).startsWith('inv_')) {
      const invId = id.replace('inv_', '');
      const inv = await Invitation.findByPk(invId);
      if (inv) {
        await inv.destroy();
        return res.send("Seeded resident removed from whitelist.");
      }
      return res.status(404).send("Invitation not found.");
    }

    const user = await User.findByPk(id);
    if (!user) return res.status(404).send(`User not found with id: ${id}`);

    // Cleanup user tokens, documents
    await RefreshToken.destroy({ where: { username: user.username } });
    await UserDocument.destroy({ where: { username: user.username } });
    await Notification.destroy({ where: { username: user.username } });
    if (user.email) {
      await Invitation.destroy({ where: { email: user.email } });
    }
    await user.destroy();

    res.send("User deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 5. GET: Pending approvals
exports.getPendingApprovals = async (req, res) => {
  try {
    const { callerRole, callerBlock } = req.query;
    const effectiveRole = (callerRole || (req.user && req.user.role) || 'ROLE_ADMIN').toUpperCase();

    if (effectiveRole === 'ROLE_COMMUNITY_ADMIN') {
      if (!callerBlock) return res.status(400).send("Caller block is required for community admin.");

      const pending = await User.findAll({
        where: {
          role: { [Op.in]: ['ROLE_RESIDENT', 'ROLE_HOUSEHOLD_USER'] },
          status: 'PENDING',
          apartmentBlock: callerBlock
        }
      });
      return res.json(pending);
    } else if (['ROLE_ADMIN', 'ADMIN'].includes(effectiveRole)) {
      const pending = await User.findAll({
        where: {
          role: 'ROLE_COMMUNITY_ADMIN',
          status: 'PENDING'
        }
      });
      return res.json(pending);
    } else {
      return res.status(403).send("Access denied. Invalid caller role.");
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 6. PUT: Approve or reject registration
exports.actionPendingApproval = async (req, res) => {
  try {
    const { id } = req.params;
    const { callerRole, callerBlock, status, waterRatePerLiter } = req.query;

    if (!['APPROVED', 'REJECTED'].includes((status || '').toUpperCase())) {
      return res.status(400).send("Invalid status action. Must be APPROVED or REJECTED.");
    }

    const user = await User.findByPk(id);
    if (!user) return res.status(404).send(`User not found with id: ${id}`);

    if (user.status !== 'PENDING') {
      return res.status(400).send("User registration is not pending approval.");
    }

    if (callerRole.toUpperCase() === 'ROLE_COMMUNITY_ADMIN') {
      if (!callerBlock || !user.apartmentBlock || callerBlock.toLowerCase() !== user.apartmentBlock.toLowerCase()) {
        return res.status(403).send("Access denied. You can only approve residents in your block.");
      }
    } else if (callerRole.toUpperCase() === 'ROLE_ADMIN') {
      if (user.role !== 'ROLE_COMMUNITY_ADMIN') {
        return res.status(403).send("Access denied. Super Admin can only approve or reject Community Admins.");
      }
    }

    user.status = status.toUpperCase();
    if (waterRatePerLiter != null) {
      user.waterRatePerLiter = Number(waterRatePerLiter);
    }
    await user.save();

    if (status.toUpperCase() === 'APPROVED') {
      await syncUserToHousehold(user);
    }

    await Notification.create({
      username: user.username,
      type: 'APPROVAL_STATUS',
      title: `Registration ${status.toUpperCase() === 'APPROVED' ? 'Approved' : 'Rejected'}`,
      message: `Your registration request has been ${status.toLowerCase()} by administrator.`,
      isRead: false,
      createdAt: new Date()
    });

    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 7. PUT: Update user status (Active / Suspended)
exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.query;
    if (!status) return res.status(400).send("Status is required.");

    const user = await User.findByPk(id);
    if (!user) return res.status(404).send(`User not found with id: ${id}`);

    user.status = status.toUpperCase();
    await user.save();

    res.send(`User status has been updated to ${status.toLowerCase()} successfully.`);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 8. POST: Single household user invite / resident seeding
exports.inviteHouseholdUser = async (req, res) => {
  try {
    const { callerRole, callerUsername, callerBlock } = req.query;
    const { fullName, email, houseNumber, meterId } = req.body;

    if (!['ROLE_COMMUNITY_ADMIN', 'ROLE_ADMIN'].includes((callerRole || '').toUpperCase())) {
      return res.status(403).send("Access denied. Only Community Admins and Admins can seed residents.");
    }

    if (!fullName || !email || !houseNumber) {
      return res.status(400).send("Full Name, Email, and House Number are required.");
    }

    const cleanEmail = email.trim().toLowerCase();
    const userExists = await User.findOne({ where: { email: cleanEmail } });
    if (userExists) {
      return res.status(400).send("Error: User already exists and has registered in the system.");
    }

    const communityAdmin = await User.findOne({ where: { username: callerUsername } });
    const colonyName = communityAdmin ? communityAdmin.colonyName : 'AquaFlow';
    const block = callerBlock || communityAdmin?.apartmentBlock || 'General';

    const token = crypto.randomUUID();
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + 60); // 60 days validity

    let invitation = await Invitation.findOne({ where: { email: cleanEmail } });
    if (invitation) {
      if (invitation.status === 'REGISTERED') {
        return res.status(400).send("Error: This resident has already completed registration!");
      }
      invitation.fullName = fullName.trim();
      invitation.token = token;
      invitation.expiryDate = expiry;
      invitation.status = 'PENDING';
      invitation.colonyName = colonyName;
      invitation.apartmentBlock = block;
      invitation.houseNumber = houseNumber.trim();
      invitation.invitedBy = callerUsername;
      invitation.meterId = meterId ? meterId.trim() : null;
      await invitation.save();
    } else {
      invitation = await Invitation.create({
        email: cleanEmail,
        fullName: fullName.trim(),
        token,
        expiryDate: expiry,
        colonyName,
        apartmentBlock: block,
        houseNumber: houseNumber.trim(),
        invitedBy: callerUsername,
        meterId: meterId ? meterId.trim() : null,
        status: 'PENDING'
      });
    }

    // Attempt email delivery if mail server is online; never crash if SMTP credentials are blank
    try {
      const inviteUrl = `${req.protocol}://${req.get('host')}/register`;
      await emailService.sendInvitationEmail(cleanEmail, fullName, inviteUrl, colonyName, block, houseNumber);
    } catch (mailErr) {
      console.warn(`[Notice] Whitelist email notification skipped (${mailErr.message}), resident seeded successfully.`);
    }

    res.json(invitation);
  } catch (err) {
    console.error('Error in inviteHouseholdUser:', err);
    res.status(500).json({ error: err.message });
  }
};

// 9. POST: Bulk invite / seed residents via CSV
exports.bulkInviteHouseholdUsers = async (req, res) => {
  try {
    const { callerRole, callerUsername, callerBlock } = req.query;
    const file = req.file;

    if (!file) return res.status(400).send("CSV file is required.");

    const csvContent = file.buffer.toString('utf-8');
    const lines = csvContent.split(/\r?\n/).filter(l => l.trim().length > 0);

    const communityAdmin = await User.findOne({ where: { username: callerUsername } });
    const colonyName = communityAdmin ? communityAdmin.colonyName : 'AquaFlow';
    const block = callerBlock || communityAdmin?.apartmentBlock || 'General';

    // Auto-detect if user uploaded a water usage CSV instead of resident list
    const headerLine = (lines[0] || '').toLowerCase().replace(/[\s_#]/g, '');
    if (headerLine.includes('readingliter') || headerLine.includes('readingdate') || headerLine.includes('waterusage') || headerLine.includes('liter')) {
      let count = 0;
      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(',').map(p => p.trim());
        if (parts.length >= 2) {
          const house = parts[0];
          const bName = parts.length >= 4 ? parts[1] : block;
          const dStr = parts.length >= 4 ? parts[2] : (parts.length === 3 ? parts[1] : new Date().toISOString().split('T')[0]);
          const liters = parseFloat(parts.length >= 4 ? parts[3] : (parts.length === 3 ? parts[2] : parts[1]));
          const type = parts.length >= 5 ? parts[4] : 'MONTHLY';
          if (house && !isNaN(liters)) {
            await WaterUsageLog.create({
              houseNumber: house,
              apartmentBlock: bName || block,
              readingDate: dStr || new Date().toISOString().split('T')[0],
              readingLiters: liters,
              source: 'CSV',
              logType: (type || 'MONTHLY').toUpperCase(),
              status: 'Normal'
            });
            count++;
          }
        }
      }
      return res.json({
        message: `Detected Water Usage CSV! Successfully imported ${count} water usage records.`
      });
    }

    let successCount = 0;
    let skippedCount = 0;

    // Expected CSV: fullName,email,houseNumber,meterId
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map(p => p.trim());
      if (parts.length >= 3) {
        const [fullName, email, houseNumber, meterId] = parts;
        if (email && email.includes('@')) {
          const cleanEmail = email.toLowerCase();
          const userExists = await User.findOne({ where: { email: cleanEmail } });
          if (userExists) {
            skippedCount++;
            continue;
          }

          const token = crypto.randomUUID();
          const expiry = new Date();
          expiry.setDate(expiry.getDate() + 60);

          await Invitation.upsert({
            email: cleanEmail,
            fullName: fullName || 'Resident',
            token,
            expiryDate: expiry,
            colonyName,
            apartmentBlock: block,
            houseNumber: houseNumber || '101',
            invitedBy: callerUsername,
            meterId: meterId || null,
            status: 'PENDING'
          });

          successCount++;
        }
      }
    }

    res.json({
      message: `Successfully seeded ${successCount} resident(s) into your community whitelist.` +
        (skippedCount > 0 ? ` (${skippedCount} already registered)` : '')
    });
  } catch (err) {
    console.error('Error in bulkInviteHouseholdUsers:', err);
    res.status(500).json({ error: err.message });
  }
};

// 9.1 GET: Retrieve seeded residents whitelist for Community Admin
exports.getSeededResidents = async (req, res) => {
  try {
    const { callerUsername, callerBlock } = req.query;
    const whereClause = {};

    if (callerUsername) {
      whereClause.invitedBy = callerUsername;
    }
    if (callerBlock) {
      whereClause.apartmentBlock = callerBlock;
    }

    const seededList = await Invitation.findAll({
      where: whereClause,
      order: [['id', 'DESC']]
    });

    res.json(seededList);
  } catch (err) {
    console.error('Error in getSeededResidents:', err);
    res.status(500).json({ error: err.message });
  }
};

// 10. GET: Pending verifications
exports.getPendingVerifications = async (req, res) => {
  try {
    const { callerRole, callerBlock } = req.query;
    const effectiveRole = (callerRole || (req.user && req.user.role) || 'ROLE_ADMIN').toUpperCase();

    let whereClause = { verificationStatus: 'PENDING_VERIFICATION' };

    if (effectiveRole === 'ROLE_COMMUNITY_ADMIN') {
      if (callerBlock) whereClause.apartmentBlock = callerBlock;
    }
    // Super admin or admin sees all pending verifications

    const pending = await User.findAll({ where: whereClause });
    res.json(pending);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 11. PUT: Action resident verification
exports.actionResidentVerification = async (req, res) => {
  try {
    const { residentId } = req.params;
    const { callerRole, action } = req.query;
    const { reason } = req.body || {};

    if (!['ROLE_COMMUNITY_ADMIN', 'ROLE_ADMIN'].includes((callerRole || '').toUpperCase())) {
      return res.status(403).send("Access denied. Only Community Admins and Admins can verify documents.");
    }

    const resident = await User.findByPk(residentId);
    if (!resident) return res.status(404).send(`Resident not found with ID: ${residentId}`);

    if (['REJECT', 'REQUEST_REUPLOAD'].includes((action || '').toUpperCase()) && (!reason || !reason.trim())) {
      return res.status(400).send("Error: Rejection reason is mandatory when rejecting or requesting re-upload.");
    }

    const act = (action || '').toUpperCase();
    if (act === 'APPROVE') {
      resident.verificationStatus = 'VERIFIED';
      resident.verificationRejectReason = null;
      await Notification.create({
        username: resident.username,
        type: 'VERIFICATION_APPROVED',
        title: 'Identity Verified ✓',
        message: 'Your residency documents have been verified and approved by your Community Admin. You now have full access to your dashboard.',
        isRead: false,
        createdAt: new Date()
      });
      await syncUserToHousehold(resident);
    } else if (act === 'REJECT') {
      resident.verificationStatus = 'REJECTED';
      resident.verificationRejectReason = reason;
      await Notification.create({
        username: resident.username,
        type: 'VERIFICATION_REJECTED',
        title: 'Verification Rejected',
        message: `Your document was rejected. Reason: ${reason}. Please re-upload a valid document.`,
        isRead: false,
        createdAt: new Date()
      });
    } else if (act === 'REQUEST_REUPLOAD') {
      resident.verificationStatus = 'REJECTED';
      resident.verificationRejectReason = `Re-upload requested: ${reason}`;
      await Notification.create({
        username: resident.username,
        type: 'VERIFICATION_REUPLOAD',
        title: 'Re-upload Required',
        message: `Your Community Admin has requested you to re-upload your documents. Reason: ${reason}`,
        isRead: false,
        createdAt: new Date()
      });
    } else {
      return res.status(400).send("Invalid action. Must be APPROVE, REJECT, or REQUEST_REUPLOAD.");
    }

    await resident.save();
    res.json(resident);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
