const bcrypt = require('bcryptjs');
const { User, UserDocument, Notification } = require('../models');
const { Op } = require('sequelize');

// 1. GET User Profile
exports.getUserProfile = async (req, res) => {
  try {
    const { username } = req.params;
    const user = await User.findOne({ where: { username } });
    if (!user) {
      return res.status(404).json({ error: `User not found with username: ${username}` });
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 2. PUT Update User Profile
exports.updateUserProfile = async (req, res) => {
  try {
    const { username } = req.params;
    const { email, gender, fullName, mobileNumber, whatsAppNumber } = req.body;

    const user = await User.findOne({ where: { username } });
    if (!user) {
      return res.status(404).json({ error: `User not found with username: ${username}` });
    }

    if (email) user.email = email.trim().toLowerCase();
    if (gender) user.gender = gender;
    if (fullName) user.fullName = fullName;
    if (mobileNumber) user.mobileNumber = mobileNumber;
    if (whatsAppNumber) user.whatsAppNumber = whatsAppNumber;

    await user.save();
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 3. GET contacts for user
exports.getUserContacts = async (req, res) => {
  try {
    const { username } = req.params;
    const user = await User.findOne({ where: { username } });
    if (!user) {
      return res.status(404).json({ error: `User not found with username: ${username}` });
    }

    const contacts = [];
    const superAdmins = await User.findAll({ where: { role: 'ROLE_ADMIN' } });

    if (user.role === 'ROLE_RESIDENT' || user.role === 'ROLE_HOUSEHOLD_USER') {
      if (user.apartmentBlock) {
        const communityAdmins = await User.findAll({
          where: {
            role: 'ROLE_COMMUNITY_ADMIN',
            apartmentBlock: user.apartmentBlock
          }
        });
        contacts.push(...communityAdmins);
      }
      contacts.push(...superAdmins);
    } else if (user.role === 'ROLE_COMMUNITY_ADMIN') {
      contacts.push(...superAdmins);
    }

    const safeContacts = contacts
      .filter(c => !c.status || c.status === 'APPROVED')
      .map(c => ({
        id: c.id,
        username: c.username,
        fullName: c.fullName,
        mobileNumber: c.mobileNumber,
        whatsAppNumber: c.whatsAppNumber,
        email: c.email,
        role: c.role,
        apartmentBlock: c.apartmentBlock,
        colonyName: c.colonyName,
        gender: c.gender,
        houseNumber: c.houseNumber
      }));

    res.json(safeContacts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 4. POST: Upload Document for ID Verification
exports.uploadVerificationDocument = async (req, res) => {
  try {
    const { username, documentType } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).send("Error: File is required.");
    }

    const user = await User.findOne({ where: { username } });
    if (!user) {
      return res.status(404).send(`Error: User not found with username: ${username}`);
    }

    // Overwrite existing doc of same type
    await UserDocument.destroy({
      where: { username, documentType }
    });

    await UserDocument.create({
      username,
      documentType,
      fileName: file.originalname,
      fileType: file.mimetype,
      fileContent: file.buffer
    });

    user.verificationStatus = 'PENDING_VERIFICATION';
    await user.save();

    // Notify Community Admin
    if (user.apartmentBlock) {
      const communityAdmins = await User.findAll({
        where: {
          role: 'ROLE_COMMUNITY_ADMIN',
          apartmentBlock: user.apartmentBlock
        }
      });
      for (const ca of communityAdmins) {
        await Notification.create({
          username: ca.username,
          type: 'VERIFICATION_REQUEST',
          title: 'New Verification Document',
          message: `Resident '${user.fullName || user.username}' (${user.houseNumber}) has uploaded a ${documentType} for verification.`,
          isRead: false,
          createdAt: new Date()
        });
      }
    }

    res.json({
      message: 'Document uploaded successfully. Status set to PENDING_VERIFICATION.',
      status: 'PENDING_VERIFICATION'
    });
  } catch (err) {
    res.status(400).send(`Error: Failed to process uploaded file: ${err.message}`);
  }
};

// 5. GET: Retrieve user uploaded documents metadata
exports.getUserDocuments = async (req, res) => {
  try {
    const { username } = req.params;
    const docs = await UserDocument.findAll({
      where: { username },
      attributes: ['id', 'documentType', 'fileName', 'fileType']
    });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 6. GET: Download / View uploaded document binary content
exports.downloadDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await UserDocument.findByPk(id);
    if (!doc) {
      return res.status(404).send(`Error: Document not found with ID: ${id}`);
    }

    res.setHeader('Content-Type', doc.fileType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${doc.fileName}"`);
    res.send(doc.fileContent);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 7. PUT Change Password
exports.changePassword = async (req, res) => {
  try {
    const { username } = req.params;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).send("Error: Current password and new password are required.");
    }
    if (newPassword.length < 6) {
      return res.status(400).send("Error: New password must be at least 6 characters long.");
    }

    const user = await User.findOne({ where: { username } });
    if (!user) {
      return res.status(404).send(`Error: User not found with username: ${username}`);
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).send("Error: Incorrect current password.");
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    await Notification.create({
      username: user.username,
      type: 'PASSWORD_CHANGE',
      title: 'Password Updated Successfully',
      message: 'Your account password was updated successfully. If you did not perform this change, contact administrator immediately.',
      isRead: false,
      createdAt: new Date()
    });

    res.json({ message: 'Password updated successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
