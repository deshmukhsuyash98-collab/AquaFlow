const bcrypt = require('bcryptjs');
const { 
  User, Colony, Building, Apartment, Household, TariffPlan 
} = require('../models');
const { Op } = require('sequelize');

const ADMIN_USERNAME = 'suyash';
const ADMIN_EMAIL = 'deshmukhsuyash97@gmail.com';
const ADMIN_PASSWORD = 'Suyash1234@';
const ADMIN_FULLNAME = 'Suyash';

const DEFAULT_USER_PASSWORD = 'Krishna1234@';

async function ensureAdminExists() {
  try {
    // 1. Ensure Super Admin exists & is synced
    let admin = await User.findOne({
      where: {
        [Op.or]: [
          { username: ADMIN_USERNAME },
          { username: 'krishna' },
          { email: ADMIN_EMAIL },
          { email: 'pwjeeprayas@gmail.com' }
        ]
      }
    });

    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);

    if (!admin) {
      admin = await User.create({
        username: ADMIN_USERNAME,
        email: ADMIN_EMAIL,
        password: hashedPassword,
        role: 'ROLE_ADMIN',
        houseNumber: '313',
        colonyName: null,
        apartmentBlock: null,
        gender: 'Male',
        fullName: ADMIN_FULLNAME,
        mobileNumber: '9876543210',
        whatsAppNumber: '9876543210',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      });
      console.log(`[AquaFlow] Super Admin seeded: ${ADMIN_USERNAME} (${ADMIN_EMAIL})`);
    } else {
      admin.username = ADMIN_USERNAME;
      admin.email = ADMIN_EMAIL;
      admin.fullName = ADMIN_FULLNAME;
      admin.password = hashedPassword;
      admin.role = 'ROLE_ADMIN';
      admin.status = 'APPROVED';
      admin.verificationStatus = 'APPROVED';
      admin.colonyName = null;
      admin.apartmentBlock = null;
      await admin.save();
      console.log(`[AquaFlow] Super Admin synced: ${ADMIN_USERNAME} (${ADMIN_EMAIL})`);
    }

    // 2. Automatically seed demo data if colonies/users are missing
    await seedDemoData();
  } catch (err) {
    console.error('[AquaFlow] Error in data initialization:', err);
  }
}

async function seedDemoData() {
  try {
    const commonHash = await bcrypt.hash(DEFAULT_USER_PASSWORD, 10);

    // 1. Seed Colonies
    const [c1] = await Colony.findOrCreate({
      where: { colonyName: 'Bharat Nagar' },
      defaults: { colonyName: 'Bharat Nagar', address: 'Bhopal, MP' }
    });
    const [c2] = await Colony.findOrCreate({
      where: { colonyName: 'Amarpur' },
      defaults: { colonyName: 'Amarpur', address: 'Bhopal, MP' }
    });

    // 2. Seed Apartments
    const [apt1] = await Apartment.findOrCreate({
      where: { name: 'Bharat Nagar' },
      defaults: { name: 'Bharat Nagar', address: 'Bhopal, MP' }
    });
    const [apt2] = await Apartment.findOrCreate({
      where: { name: 'Amarpur' },
      defaults: { name: 'Amarpur', address: 'Bhopal, MP' }
    });

    // 3. Seed Buildings
    await Building.findOrCreate({
      where: { buildingName: 'Taj Mahal', colonyId: c1.id },
      defaults: { buildingName: 'Taj Mahal', colonyId: c1.id }
    });
    await Building.findOrCreate({
      where: { buildingName: 'Block A2', colonyId: c2.id },
      defaults: { buildingName: 'Block A2', colonyId: c2.id }
    });

    // 4. Seed Households
    const households = [
      { houseNumber: '101', block: 'Taj Mahal', flatSizeSqft: 1200, occupancy: 4, apartmentId: apt1.id },
      { houseNumber: '102', block: 'Taj Mahal', flatSizeSqft: 1100, occupancy: 3, apartmentId: apt1.id },
      { houseNumber: '103', block: 'Taj Mahal', flatSizeSqft: 1500, occupancy: 5, apartmentId: apt1.id },
      { houseNumber: '201', block: 'Block A2', flatSizeSqft: 1250, occupancy: 4, apartmentId: apt2.id },
      { houseNumber: '202', block: 'Block A2', flatSizeSqft: 1300, occupancy: 3, apartmentId: apt2.id },
      { houseNumber: '203', block: 'Block A2', flatSizeSqft: 1400, occupancy: 5, apartmentId: apt2.id }
    ];
    for (const h of households) {
      await Household.findOrCreate({
        where: { houseNumber: h.houseNumber },
        defaults: h
      });
    }

    // 5. Seed Tariff Plans
    const tariffPlans = [
      {
        planName: 'Default Standard Tariff',
        tier1LimitKL: 10,
        tier1RatePerKL: 25.0,
        tier2RatePerKL: 45.0,
        tier3LimitKL: 25.0,
        tier3RatePerKL: 75.0,
        fixedCharge: 150.0,
        apartmentId: apt1.id,
        isActive: true
      },
      {
        planName: 'Amarpur Residential Tariff',
        tier1LimitKL: 12,
        tier1RatePerKL: 20.0,
        tier2RatePerKL: 40.0,
        tier3LimitKL: 30.0,
        tier3RatePerKL: 65.0,
        fixedCharge: 120.0,
        apartmentId: apt2.id,
        isActive: true
      }
    ];
    for (const t of tariffPlans) {
      await TariffPlan.findOrCreate({
        where: { planName: t.planName },
        defaults: t
      });
    }

    // 6. Seed Community Admins & Residents from USERS.md
    const users = [
      {
        username: 'abhay',
        email: 'abhay.raj@gmail.com',
        password: commonHash,
        fullName: 'Abhay Raj',
        role: 'ROLE_COMMUNITY_ADMIN',
        colonyName: 'Bharat Nagar',
        apartmentBlock: 'Taj Mahal',
        houseNumber: 'TM-ADMIN',
        gender: 'Male',
        mobileNumber: '9876543220',
        whatsAppNumber: '9876543220',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      },
      {
        username: 'sushant',
        email: 'sushant.amarpur@gmail.com',
        password: commonHash,
        fullName: 'Sushant Kumar',
        role: 'ROLE_COMMUNITY_ADMIN',
        colonyName: 'Amarpur',
        apartmentBlock: 'Block A2',
        houseNumber: 'A2-ADMIN',
        gender: 'Male',
        mobileNumber: '9876543230',
        whatsAppNumber: '9876543230',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      },
      {
        username: 'yash',
        email: 'yash.tajmahal@gmail.com',
        password: commonHash,
        fullName: 'Yash Kumar',
        role: 'ROLE_USER',
        colonyName: 'Bharat Nagar',
        apartmentBlock: 'Taj Mahal',
        houseNumber: '101',
        gender: 'Male',
        mobileNumber: '9876543221',
        whatsAppNumber: '9876543221',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      },
      {
        username: 'ramendra',
        email: 'ramendra.tajmahal@gmail.com',
        password: commonHash,
        fullName: 'Ramendra Singh',
        role: 'ROLE_USER',
        colonyName: 'Bharat Nagar',
        apartmentBlock: 'Taj Mahal',
        houseNumber: '102',
        gender: 'Male',
        mobileNumber: '9876543222',
        whatsAppNumber: '9876543222',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      },
      {
        username: 'vivek',
        email: 'vivek.tajmahal@gmail.com',
        password: commonHash,
        fullName: 'Vivek Sharma',
        role: 'ROLE_USER',
        colonyName: 'Bharat Nagar',
        apartmentBlock: 'Taj Mahal',
        houseNumber: '103',
        gender: 'Male',
        mobileNumber: '9876543223',
        whatsAppNumber: '9876543223',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      },
      {
        username: 'ayush',
        email: 'ayush.amarpur@gmail.com',
        password: commonHash,
        fullName: 'Ayush Kumar',
        role: 'ROLE_USER',
        colonyName: 'Amarpur',
        apartmentBlock: 'Block A2',
        houseNumber: '201',
        gender: 'Male',
        mobileNumber: '9876543231',
        whatsAppNumber: '9876543231',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      },
      {
        username: 'adarsh',
        email: 'adarsh.amarpur@gmail.com',
        password: commonHash,
        fullName: 'Adarsh Singh',
        role: 'ROLE_USER',
        colonyName: 'Amarpur',
        apartmentBlock: 'Block A2',
        houseNumber: '202',
        gender: 'Male',
        mobileNumber: '9876543232',
        whatsAppNumber: '9876543232',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      },
      {
        username: 'chhotu',
        email: 'chhotu.amarpur@gmail.com',
        password: commonHash,
        fullName: 'Chhotu Sharma',
        role: 'ROLE_USER',
        colonyName: 'Amarpur',
        apartmentBlock: 'Block A2',
        houseNumber: '203',
        gender: 'Male',
        mobileNumber: '9876543233',
        whatsAppNumber: '9876543233',
        status: 'APPROVED',
        verificationStatus: 'APPROVED'
      }
    ];

    for (const u of users) {
      await User.findOrCreate({
        where: { username: u.username },
        defaults: u
      });
    }

    console.log('[AquaFlow] Demo dataset verified/seeded successfully.');
  } catch (err) {
    console.error('[AquaFlow] Error seeding demo data:', err);
  }
}

module.exports = { 
  ensureAdminExists,
  seedDemoData,
  ADMIN_USERNAME,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  ADMIN_FULLNAME
};
