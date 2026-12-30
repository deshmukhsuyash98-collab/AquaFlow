const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { Op } = require('sequelize');
const { 
  User, 
  Apartment, 
  Household, 
  Notification, 
  RefreshToken, 
  Invitation, 
  OtpToken 
} = require('../models');
const { generateToken } = require('../services/jwtUtils');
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

// 0. Check Username
exports.checkUsername = async (req, res) => {
  try {
    const { username } = req.query;
    if (!username) return res.json({ exists: false });

    const user = await User.findOne({
      where: {
        username: {
          [Op.like]: username.trim()
        }
      }
    });

    res.json({ exists: !!user });
  } catch (err) {
    console.error('Error in checkUsername:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// 0.1 Check & Verify Email against Community Admin Whitelist
exports.verifyEmail = async (req, res) => {
  try {
    const { email } = req.query;
    if (!email || !email.includes('@')) {
      return res.json({ exists: false, whitelisted: false, message: "Invalid email" });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check if user already registered in the system
    const existingUser = await User.findOne({
      where: {
        email: { [Op.like]: cleanEmail }
      }
    });

    if (existingUser) {
      return res.json({
        exists: true,
        alreadyRegistered: true,
        whitelisted: true,
        message: "User already exists with this email address! Please log in instead."
      });
    }

    // 2. Check if email was seeded by a Community Admin (in Invitation / Whitelist table)
    const seeded = await Invitation.findOne({
      where: {
        email: { [Op.like]: cleanEmail }
      }
    });

    if (!seeded) {
      return res.json({
        exists: false,
        alreadyRegistered: false,
        whitelisted: false,
        message: `Your email (${cleanEmail}) has not been added by any Community Admin. Please contact your Community Admin to add your details first.`
      });
    }

    if (seeded.status === 'REGISTERED' || seeded.status === 'COMPLETED') {
      return res.json({
        exists: true,
        alreadyRegistered: true,
        whitelisted: true,
        message: "User already exists! This email has already completed registration. Please log in."
      });
    }

    // Whitelisted and eligible to register
    return res.json({
      exists: false,
      alreadyRegistered: false,
      whitelisted: true,
      fullName: seeded.fullName,
      colonyName: seeded.colonyName,
      apartmentBlock: seeded.apartmentBlock,
      houseNumber: seeded.houseNumber,
      meterId: seeded.meterId,
      invitedBy: seeded.invitedBy,
      message: `Verified! You are whitelisted by Community Admin (${seeded.invitedBy || 'Admin'}) for ${seeded.colonyName || 'Colony'} - ${seeded.apartmentBlock || 'Block'}.`
    });
  } catch (err) {
    console.error('Error in verifyEmail:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// 1. USER & COMMUNITY ADMIN REGISTRATION GATEWAY
exports.register = async (req, res) => {
  try {
    const {
      username,
      email,
      password,
      role,
      colonyName,
      apartmentBlock,
      houseNumber,
      fullName,
      mobileNumber,
      whatsAppNumber,
      gender
    } = req.body;

    if (!email || !email.includes('@')) {
      return res.status(400).send("Error: Email must contain '@' and be a valid address.");
    }

    const cleanUsername = (username || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    // 1. Check if user already exists with this email
    const existingEmail = await User.findOne({
      where: {
        email: { [Op.like]: cleanEmail }
      }
    });
    if (existingEmail) {
      return res.status(400).send("Error: User already exists with this email address! Please log in instead.");
    }

    // 2. Check if username is already taken
    const existingUser = await User.findOne({
      where: {
        username: { [Op.like]: cleanUsername }
      }
    });
    if (existingUser) {
      return res.status(400).send("Error: Username is already taken!");
    }

    const cleanMobile = (mobileNumber || '').trim();
    if (!/^\d{10}$/.test(cleanMobile)) {
      return res.status(400).send("Error: Mobile number must be exactly 10 digits.");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const requestedRole = (role || 'RESIDENT').toUpperCase();
    const isResident = ['RESIDENT', 'ROLE_RESIDENT', 'USER', 'ROLE_USER'].includes(requestedRole);

    if (isResident) {
      // 3. User is ONLY able to register if email exists in Community Admin's seeded list
      const seeded = await Invitation.findOne({
        where: {
          email: { [Op.like]: cleanEmail }
        }
      });

      if (!seeded) {
        return res.status(403).send(
          `Registration failed: Your email (${cleanEmail}) has not been added by any Community Admin. Please contact your Community Admin to add your details first.`
        );
      }

      // Check if user has already registered once
      if (seeded.status === 'REGISTERED' || seeded.status === 'COMPLETED') {
        return res.status(400).send("Error: User already exists! This email is already registered. Please log in instead.");
      }

      // Pre-fill and bind community properties from the Community Admin's seeded record
      const finalColony = seeded.colonyName || colonyName || 'Community';
      const finalBlock = seeded.apartmentBlock || apartmentBlock || 'General';
      const finalHouse = seeded.houseNumber || houseNumber || '101';
      const finalMeterId = seeded.meterId || null;
      const finalName = fullName || seeded.fullName || cleanUsername;

      const newUser = await User.create({
        username: cleanUsername,
        email: cleanEmail,
        password: hashedPassword,
        role: 'ROLE_USER',
        houseNumber: finalHouse,
        colonyName: finalColony,
        apartmentBlock: finalBlock,
        meterId: finalMeterId,
        gender: gender || 'Male',
        fullName: finalName,
        mobileNumber: cleanMobile,
        whatsAppNumber: whatsAppNumber || cleanMobile,
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      });

      // Mark the whitelist record as REGISTERED so they cannot register again
      seeded.status = 'REGISTERED';
      await seeded.save();

      // Ensure user is synced to Household record
      await syncUserToHousehold(newUser);

      // Create a welcome notification for the user
      await Notification.create({
        username: cleanUsername,
        type: 'WELCOME',
        title: 'Welcome to AquaFlow!',
        message: `Your household account for ${finalColony} (${finalBlock} - House ${finalHouse}) has been activated successfully.`,
        isRead: false,
        createdAt: new Date()
      });

      return res.send(`Registration successful! You are now registered under ${finalColony} (${finalBlock}). You can now log in with your credentials.`);
    } else {
      // Community Admin request (or fallback)
      const assignedRole = requestedRole.startsWith('ROLE_') ? requestedRole : `ROLE_${requestedRole}`;

      const newUser = await User.create({
        username: cleanUsername,
        email: cleanEmail,
        password: hashedPassword,
        role: assignedRole,
        houseNumber: houseNumber || null,
        colonyName: colonyName || null,
        apartmentBlock: apartmentBlock || null,
        gender: gender || null,
        fullName: fullName || null,
        mobileNumber: cleanMobile,
        whatsAppNumber: whatsAppNumber || cleanMobile,
        status: 'PENDING',
        verificationStatus: 'NOT_SUBMITTED'
      });

      // Notify Super Admins
      const block = apartmentBlock || 'Unassigned';
      const notifTitle = 'New Community Admin Request';
      const notifMessage = `A new Community Admin registration request has been received from '${fullName || cleanUsername}' (${colonyName || 'Community'} - ${block}).`;

      const superAdmins = await User.findAll({
        where: {
          role: 'ROLE_ADMIN',
          status: 'APPROVED'
        }
      });

      for (const admin of superAdmins) {
        await Notification.create({
          username: admin.username,
          type: 'APPROVAL_REQUEST',
          title: notifTitle,
          message: notifMessage,
          isRead: false,
          createdAt: new Date()
        });
      }

      res.send("Your Community Admin registration request has been submitted successfully and is pending Super Admin approval.");
    }
  } catch (err) {
    console.error('Error in register:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 2. LOGIN (Username OR Email)
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).send("Error: Either your username/email or password is wrong.");
    }

    const loginInput = username.trim();
    let user;

    if (loginInput.includes('@')) {
      user = await User.findOne({
        where: {
          email: { [Op.like]: loginInput.toLowerCase() }
        }
      });
    } else {
      user = await User.findOne({
        where: {
          username: { [Op.like]: loginInput }
        }
      });
    }

    if (!user) {
      return res.status(400).send("Error: Either your username/email or password is wrong.");
    }

    if (user.status === 'REJECTED') {
      return res.status(400).send("Error: Your account registration request was rejected by the administrator.");
    }
    if (user.status === 'PENDING') {
      return res.status(400).send("Error: Your account registration is pending administrator approval.");
    }
    if (user.status === 'SUSPENDED') {
      return res.status(400).send("Error: Your account has been suspended by the administrator.");
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).send("Error: Either your username/email or password is wrong.");
    }

    // Ensure role has ROLE_ prefix if needed
    let userRole = user.role;
    if (userRole === 'COMMUNITY_ADMIN') {
      userRole = 'ROLE_COMMUNITY_ADMIN';
      user.role = 'ROLE_COMMUNITY_ADMIN';
      await user.save();
    } else if (userRole === 'ADMIN') {
      userRole = 'ROLE_ADMIN';
      user.role = 'ROLE_ADMIN';
      await user.save();
    }

    // Generate JWT Access Token (24 hours)
    const token = generateToken(user.username, userRole);

    // Generate Refresh Token (7 days)
    const refreshUUID = crypto.randomUUID();
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 7);

    await RefreshToken.create({
      username: user.username,
      token: refreshUUID,
      expiryDate: expiryDate
    });

    res.json({
      token,
      refreshToken: refreshUUID,
      username: user.username,
      role: userRole,
      email: user.email,
      houseNumber: user.houseNumber,
      colonyName: user.colonyName,
      apartmentBlock: user.apartmentBlock,
      gender: user.gender,
      fullName: user.fullName,
      mobileNumber: user.mobileNumber,
      whatsAppNumber: user.whatsAppNumber,
      verificationStatus: user.verificationStatus,
      verificationRejectReason: user.verificationRejectReason
    });
  } catch (err) {
    console.error('Error in login:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 3. REFRESH TOKEN
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken: tokenStr } = req.body;
    if (!tokenStr || !tokenStr.trim()) {
      return res.status(400).send("Error: Refresh token is required.");
    }

    const tokenDoc = await RefreshToken.findOne({ where: { token: tokenStr.trim() } });
    if (!tokenDoc) {
      return res.status(400).send("Error: Invalid refresh token.");
    }

    if (new Date() > new Date(tokenDoc.expiryDate)) {
      await tokenDoc.destroy();
      return res.status(401).send("Error: Refresh token expired. Please login again.");
    }

    const user = await User.findOne({ where: { username: tokenDoc.username } });
    if (!user) {
      return res.status(400).send("Error: User not found.");
    }

    const newAccessToken = generateToken(user.username, user.role);
    const newRefreshUUID = crypto.randomUUID();
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + 7);

    tokenDoc.token = newRefreshUUID;
    tokenDoc.expiryDate = newExpiry;
    await tokenDoc.save();

    res.json({
      token: newAccessToken,
      refreshToken: newRefreshUUID
    });
  } catch (err) {
    console.error('Error in refreshToken:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 4. LOGOUT
exports.logout = async (req, res) => {
  try {
    const { refreshToken: tokenStr } = req.body;
    if (tokenStr) {
      await RefreshToken.destroy({ where: { token: tokenStr } });
    }
    res.send("Logged out successfully.");
  } catch (err) {
    console.error('Error in logout:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 5. LOGOUT ALL
exports.logoutAll = async (req, res) => {
  try {
    const { username } = req.body;
    if (!username || !username.trim()) {
      return res.status(400).send("Error: Username is required.");
    }
    await RefreshToken.destroy({ where: { username: username.trim() } });
    res.send("Logged out from all devices successfully.");
  } catch (err) {
    console.error('Error in logoutAll:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 6. INVITATION DETAILS
exports.getInviteDetails = async (req, res) => {
  try {
    const { token } = req.params;
    const invite = await Invitation.findOne({ where: { token } });
    if (!invite) {
      return res.status(400).send("Error: Invitation link is invalid or expired.");
    }

    if (new Date() > new Date(invite.expiryDate) || invite.status === 'EXPIRED') {
      invite.status = 'EXPIRED';
      await invite.save();

      if (invite.invitedBy) {
        await Notification.create({
          username: invite.invitedBy,
          type: 'INVITATION_EXPIRED',
          title: 'Invitation Expired',
          message: `Invitation sent to '${invite.fullName}' (${invite.email}) has expired.`,
          isRead: false,
          createdAt: new Date()
        });
      }
      return res.status(400).send("Error: Invitation link has expired.");
    }

    if (invite.status !== 'PENDING') {
      return res.status(400).send("Error: Invitation link has already been used.");
    }

    res.json({
      fullName: invite.fullName,
      email: invite.email,
      colonyName: invite.colonyName,
      apartmentBlock: invite.apartmentBlock,
      houseNumber: invite.houseNumber,
      invitedBy: invite.invitedBy,
      meterId: invite.meterId
    });
  } catch (err) {
    console.error('Error in getInviteDetails:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 7. COMPLETE REGISTRATION VIA INVITATION
exports.registerInvite = async (req, res) => {
  try {
    const { token, username, password, houseNumber, mobileNumber, whatsAppNumber, gender } = req.body;

    if (!token || !username || !password) {
      return res.status(400).send("Error: Token, Username, and Password are required.");
    }

    const invite = await Invitation.findOne({ where: { token } });
    if (!invite) {
      return res.status(400).send("Error: Invitation not found.");
    }

    if (new Date() > new Date(invite.expiryDate) || invite.status === 'EXPIRED') {
      invite.status = 'EXPIRED';
      await invite.save();
      return res.status(400).send("Error: Invitation expired.");
    }

    const userExists = await User.findOne({ where: { username: username.trim() } });
    if (userExists) {
      return res.status(400).send("Error: Username is already taken!");
    }

    const emailExists = await User.findOne({ where: { email: invite.email } });
    if (emailExists) {
      return res.status(400).send("Error: This email address is already registered.");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      username: username.trim(),
      email: invite.email,
      password: hashedPassword,
      role: 'ROLE_RESIDENT',
      status: 'APPROVED',
      verificationStatus: 'NOT_SUBMITTED',
      fullName: invite.fullName,
      colonyName: invite.colonyName,
      apartmentBlock: invite.apartmentBlock,
      houseNumber: invite.houseNumber || houseNumber,
      mobileNumber: mobileNumber || null,
      whatsAppNumber: whatsAppNumber || mobileNumber || null,
      gender: gender || 'female',
      meterId: invite.meterId
    });

    // Inherit tariff settings from block CA
    if (invite.apartmentBlock) {
      const blockAdmin = await User.findOne({
        where: {
          role: 'ROLE_COMMUNITY_ADMIN',
          apartmentBlock: invite.apartmentBlock
        }
      });
      if (blockAdmin) {
        if (blockAdmin.waterRatePerLiter != null) newUser.waterRatePerLiter = blockAdmin.waterRatePerLiter;
        if (blockAdmin.monthlyLimitLiters != null) newUser.monthlyLimitLiters = blockAdmin.monthlyLimitLiters;
        if (blockAdmin.excessRatePerLiter != null) newUser.excessRatePerLiter = blockAdmin.excessRatePerLiter;
        await newUser.save();
      }
    }

    await syncUserToHousehold(newUser);

    invite.status = 'COMPLETED';
    await invite.save();

    if (invite.invitedBy) {
      await Notification.create({
        username: invite.invitedBy,
        type: 'INVITATION_ACCEPTED',
        title: 'Invitation Accepted',
        message: `Resident '${invite.fullName}' (${invite.email}) has accepted the invitation and completed registration.`,
        isRead: false,
        createdAt: new Date()
      });
    }

    res.send("Registration completed successfully! You may now sign in.");
  } catch (err) {
    console.error('Error in registerInvite:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 8. FORGOT PASSWORD - REQUEST OTP
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).send("Error: Email is required.");
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ where: { email: cleanEmail } });
    if (!user) {
      return res.status(400).send("Error: No account found with that email address.");
    }

    // Rate limit check: 60s
    const lastOtp = await OtpToken.findOne({
      where: { email: cleanEmail },
      order: [['createdAt', 'DESC']]
    });

    if (lastOtp) {
      const diffSec = (new Date() - new Date(lastOtp.createdAt)) / 1000;
      if (diffSec < 60) {
        return res.status(400).send("Error: Please wait 60 seconds before requesting another OTP.");
      }
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const expiry = new Date();
    expiry.setMinutes(expiry.getMinutes() + 10);

    await OtpToken.create({
      email: cleanEmail,
      otpCode,
      expiryDate: expiry,
      createdAt: new Date(),
      verified: false
    });

    await emailService.sendForgotPasswordOtpEmail(cleanEmail, otpCode);

    res.send("A 6-digit verification OTP has been sent to your email address.");
  } catch (err) {
    console.error('Error in forgotPassword:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 9. VERIFY OTP
exports.verifyOtp = async (req, res) => {
  try {
    const { email, otpCode } = req.body;
    if (!email || !otpCode) {
      return res.status(400).send("Error: Email and OTP Code are required.");
    }

    const cleanEmail = email.trim().toLowerCase();
    const otpDoc = await OtpToken.findOne({
      where: {
        email: cleanEmail,
        otpCode: otpCode.trim()
      },
      order: [['createdAt', 'DESC']]
    });

    if (!otpDoc) {
      return res.status(400).send("Error: Invalid verification OTP.");
    }

    if (new Date() > new Date(otpDoc.expiryDate)) {
      return res.status(400).send("Error: Verification OTP has expired.");
    }

    otpDoc.verified = true;
    await otpDoc.save();

    res.json({ verified: true });
  } catch (err) {
    console.error('Error in verifyOtp:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};

// 10. RESET PASSWORD WITH OTP
exports.resetPasswordOtp = async (req, res) => {
  try {
    const { email, otpCode, newPassword } = req.body;
    if (!email || !otpCode || !newPassword) {
      return res.status(400).send("Error: Email, OTP, and New Password are required.");
    }

    const cleanEmail = email.trim().toLowerCase();
    const otpDoc = await OtpToken.findOne({
      where: {
        email: cleanEmail,
        otpCode: otpCode.trim()
      },
      order: [['createdAt', 'DESC']]
    });

    if (!otpDoc || !otpDoc.verified) {
      return res.status(400).send("Error: OTP must be verified before resetting password.");
    }

    if (new Date() > new Date(otpDoc.expiryDate)) {
      return res.status(400).send("Error: OTP has expired.");
    }

    const user = await User.findOne({ where: { email: cleanEmail } });
    if (!user) {
      return res.status(400).send("Error: User not found.");
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    // Security notifications
    if (user.role === 'ROLE_RESIDENT' && user.apartmentBlock) {
      const admins = await User.findAll({
        where: {
          role: 'ROLE_COMMUNITY_ADMIN',
          apartmentBlock: user.apartmentBlock
        }
      });
      for (const ca of admins) {
        await Notification.create({
          username: ca.username,
          type: 'PASSWORD_RESET_ALERT',
          title: 'Password Reset Alert',
          message: `Resident '${user.fullName}' (${user.email}) from apartment block '${user.apartmentBlock}' has successfully reset their password.`,
          isRead: false,
          createdAt: new Date()
        });
      }
    } else if (user.role === 'ROLE_COMMUNITY_ADMIN') {
      await Notification.create({
        username: user.username,
        type: 'PASSWORD_RESET_ALERT',
        title: 'Security Alert: Password Reset',
        message: 'Your account password has been successfully reset. If you did not request this, please contact the administrator immediately.',
        isRead: false,
        createdAt: new Date()
      });
    }

    await OtpToken.destroy({ where: { email: cleanEmail } });

    res.send("Password has been reset successfully. You may now login.");
  } catch (err) {
    console.error('Error in resetPasswordOtp:', err);
    res.status(500).send(`Error: ${err.message}`);
  }
};
