const { User, Bill, Notification } = require('../models');
const { Op } = require('sequelize');
const emailService = require('./emailService');

async function checkAndNotifyUnpaidBills() {
  const result = {};

  const communityAdmins = await User.findAll({
    where: {
      role: 'ROLE_COMMUNITY_ADMIN',
      status: 'APPROVED'
    }
  });

  for (const admin of communityAdmins) {
    const block = admin.apartmentBlock;
    if (!block) continue;

    const unpaidBills = await Bill.findAll({
      where: {
        apartmentBlock: block,
        status: { [Op.in]: ['UNPAID', 'OVERDUE'] }
      }
    });

    const uniqueHouseholds = new Set(unpaidBills.map(b => b.houseNumber).filter(Boolean));
    const count = uniqueHouseholds.size;
    result[admin.username] = count;

    if (count > 0) {
      await Notification.create({
        username: admin.username,
        type: 'BILL_REMINDER',
        title: 'Pending Water Bills Alert',
        message: `${count} households have pending water bills.`,
        isRead: false,
        createdAt: new Date()
      });
    }
  }

  return result;
}

async function sendReminderToResident(houseNumber, block) {
  const residents = await User.findAll({
    where: {
      houseNumber,
      apartmentBlock: block,
      role: { [Op.in]: ['ROLE_RESIDENT', 'ROLE_HOUSEHOLD_USER'] }
    }
  });

  for (const resident of residents) {
    if (resident.email) {
      await emailService.sendPaymentReminderEmail(resident.email, resident.fullName || resident.username);
    }

    await Notification.create({
      username: resident.username,
      type: 'BILL_REMINDER',
      title: 'Water Bill Pending',
      message: 'Dear Resident, your monthly water bill is pending. Please complete payment.',
      isRead: false,
      createdAt: new Date()
    });
  }
}

async function sendRemindersToAllUnpaidInBlock(block) {
  const unpaidBills = await Bill.findAll({
    where: {
      apartmentBlock: block,
      status: { [Op.in]: ['UNPAID', 'OVERDUE'] }
    }
  });

  const uniqueHouseholds = new Set(unpaidBills.map(b => b.houseNumber).filter(Boolean));

  for (const house of uniqueHouseholds) {
    await sendReminderToResident(house, block);
  }
}

module.exports = {
  checkAndNotifyUnpaidBills,
  sendReminderToResident,
  sendRemindersToAllUnpaidInBlock
};
