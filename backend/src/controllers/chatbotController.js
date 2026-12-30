const { Bill, Household, SupportTicket, User, WaterUsageLog } = require('../models');
const { Op } = require('sequelize');

// Process chatbot query
exports.processQuery = async (req, res) => {
  try {
    const { query = '', houseNumber = '', username = '', role = 'ROLE_HOUSEHOLD_USER', activePage = '/dashboard' } = req.body;

    const sanitizedRole = (role || '').toUpperCase();
    const sanitizedHouse = (houseNumber || '').trim();
    const sanitizedUser = (username || '').trim();

    if (sanitizedRole === 'ROLE_ADMIN' || sanitizedRole === 'SUPER_ADMIN') {
      return await processSuperAdminQuery(query, sanitizedUser, activePage, res);
    } else if (sanitizedRole === 'ROLE_COMMUNITY_ADMIN' || sanitizedRole === 'COMMUNITY_ADMIN') {
      return await processCommunityAdminQuery(query, sanitizedUser, activePage, res);
    } else {
      return await processHouseholdQuery(query, sanitizedHouse, activePage, res);
    }
  } catch (err) {
    console.error('Chatbot error:', err);
    res.json({
      answer: "I am having trouble processing that right now. Please try again.",
      actions: []
    });
  }
};

// 1. Super Admin Query Handler
async function processSuperAdminQuery(query, username, activePage, res) {
  const lower = (query || '').trim().toLowerCase();

  const paidBills = await Bill.findAll({ where: { status: 'PAID' }, attributes: ['amount', 'lateFeeAmount'] });
  const totalRevenue = paidBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  const pendingBills = await Bill.findAll({ where: { status: { [Op.in]: ['UNPAID', 'OVERDUE'] } }, attributes: ['amount', 'lateFeeAmount'] });
  const totalPending = pendingBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  const totalUsers = await User.count();
  const totalHouseholds = await Household.count();
  const escalatedTickets = await SupportTicket.findAll({ where: { escalatedToSuperAdmin: true } });

  let answer = "";
  if (lower.match(/^(hi|hello|hey|greetings|good morning).*/)) {
    answer = "Greetings Executive **Super Admin**! 👑 Welcome to **AquaMaster Executive Assistant**. How can I assist you with platform revenue metrics, community admin oversight, or escalated tickets today?";
  } else if (lower.includes('revenue') || lower.includes('collection') || lower.includes('finance') || lower.includes('paid')) {
    answer = `💰 **Platform Revenue & Collection Metrics**:\n\n• **Total Revenue Collected (Paid)**: **₹${totalRevenue.toFixed(2)}**\n• **Total Unpaid Pending Balance**: **₹${totalPending.toFixed(2)}**\n• **Total Registered Platform Users**: ${totalUsers}\n• **Total Mapped Households**: ${totalHouseholds}\n\n📌 *Detailed financial ledgers and transaction history can be monitored on the **Admin Dashboard**!*`;
  } else if (lower.includes('escalat') || lower.includes('ticket') || lower.includes('dispute')) {
    if (escalatedTickets.length > 0) {
      const top = escalatedTickets[0];
      answer = `🏛️ **Super Admin Escalated Tickets (${escalatedTickets.length} Active)**:\n\n• **Total Escalated / High-Priority Tickets**: ${escalatedTickets.length}\n📌 **Latest Escalation (#${top.ticketNumber})**:\n• **Title**: ${top.title}\n• **Category**: ${top.category}\n• **Status**: \`${top.status}\`\n• **Raised By Role**: ${top.createdByRole}\n\nReview and resolve escalations directly on the **Super Admin Tickets Page**!`;
    } else {
      answer = "🏛️ **No Pending Escalations!** There are currently zero escalated tickets requiring Super Admin intervention. All community ticket workflows are operating smoothly! 🎉";
    }
  } else if (lower.includes('admin') || lower.includes('community admin') || lower.includes('society') || lower.includes('colony') || lower.includes('block')) {
    const communityAdmins = await User.findAll({ where: { role: 'ROLE_COMMUNITY_ADMIN' } });
    answer = `👥 **Community Admins Oversight**:\n\n• **Total Registered Community Admins**: **${communityAdmins.length}**\n• **Total System Households**: ${totalHouseholds}\n\nYou can manage admin privileges, assign housing blocks, and inspect admin activities under **User Directory**!`;
  } else {
    answer = "I am **Buddy 👑**, assistant for **Super Admin**! 😊\n\nI can help you monitor **system revenue, pending collections, escalated tickets, community admins, and audit health** across all housing societies!";
  }

  const actions = [
    { label: "📊 Executive Dashboard", action: "/admin-dashboard" },
    { label: "🏛️ Escalated Tickets", action: "/super-admin-tickets" },
    { label: "👥 User Directory", action: "/user-directory" },
    { label: "📄 Platform Invoices", action: "/invoices" }
  ];

  res.json({ answer, actions });
}

// 2. Community Admin Query Handler
async function processCommunityAdminQuery(query, username, activePage, res) {
  const lower = (query || '').trim().toLowerCase();

  const admin = await User.findOne({ where: { username } });
  const block = admin && admin.apartmentBlock ? admin.apartmentBlock : 'Block A';

  const isWaterKeyword = lower.includes('water') || lower.includes('liter') || lower.includes('litre') || lower.includes('meter reading') || lower.includes('water log');
  const isActionVerb = lower.includes('add') || lower.includes('enter') || lower.includes('create') || lower.includes('insert') || lower.includes('new log') || lower.includes('record');

  if (isWaterKeyword && isActionVerb) {
    const match = query.match(/(\d+(\.\d+)?)/);
    const parsedLiters = match ? parseFloat(match[1]) : null;

    return res.json({
      answer: "Certainly! It is my absolute pleasure to assist you with adding a new water log directly right here. 😊\n\nPlease select the household resident and verify the log details below:",
      widget: "WATER_LOG_FORM",
      parsedLiters,
      actions: [
        { label: "🚰 Meter Workstation", action: "/workstation" },
        { label: "📊 Usage Analytics", action: "/usage-history" }
      ]
    });
  }

  const unpaidBills = await Bill.findAll({
    where: {
      apartmentBlock: block,
      status: { [Op.in]: ['UNPAID', 'OVERDUE'] }
    }
  });
  const unpaidTotal = unpaidBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  let answer = "";
  if (lower.match(/^(hi|hello|hey|greetings).*/)) {
    answer = `Hello Community Administrator! 👋 I am **AquaMaster Community Copilot** for **${block}**. How can I help you today?`;
  } else if (lower.includes('bill') || lower.includes('unpaid') || lower.includes('pending') || lower.includes('due')) {
    answer = `💳 **Billing Summary for ${block}**:\n\n• **Unpaid Households**: ${unpaidBills.length}\n• **Pending Collections**: ₹${unpaidTotal.toFixed(2)}\n\nYou can dispatch automated email reminders directly from the **Billing History** portal!`;
  } else {
    answer = `I am your **Community Admin Assistant** for **${block}**! 😊\n\nYou can ask me about **adding water logs, checking pending dues, sending bill reminders, or managing block tariffs**!`;
  }

  res.json({
    answer,
    actions: [
      { label: "🚰 Meter Workstation", action: "/workstation" },
      { label: "💳 Water Billing History", action: "/water-billing-history" },
      { label: "📢 Tariff Settings", action: "/tariff-settings" }
    ]
  });
}

// 3. Household Resident Query Handler
async function processHouseholdQuery(query, houseNumber, activePage, res) {
  const lower = (query || '').trim().toLowerCase();

  const unpaidBills = await Bill.findAll({
    where: {
      houseNumber,
      status: { [Op.in]: ['UNPAID', 'OVERDUE'] }
    }
  });
  const unpaidTotal = unpaidBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  const latestLog = await WaterUsageLog.findOne({
    where: { houseNumber },
    order: [['readingDate', 'DESC']]
  });

  let answer = "";
  if (lower.match(/^(hi|hello|hey).*/)) {
    answer = `Hi there! 👋 Welcome to your **AquaFlow Resident Assistant**! I can answer questions about your water usage, bills, and payment deadlines.`;
  } else if (lower.includes('bill') || lower.includes('due') || lower.includes('pay') || lower.includes('status')) {
    if (unpaidBills.length > 0) {
      answer = `💳 **Current Bill Status**:\n\nYou have **${unpaidBills.length} unpaid bill(s)** totaling **₹${unpaidTotal.toFixed(2)}**.\n• Due Date: ${unpaidBills[0].dueDate}\n\nYou can pay online securely using UPI, Card, or Net Banking on the **Bills Page**!`;
    } else {
      answer = "🎉 **All Caught Up!** You have zero pending water bills. Thank you for timely payments and water conservation!";
    }
  } else if (lower.includes('usage') || lower.includes('reading') || lower.includes('consumption')) {
    if (latestLog) {
      answer = `🚰 **Latest Meter Reading**:\n\n• Date: ${latestLog.readingDate}\n• Consumption: **${latestLog.readingLiters} Liters**\n• Status: \`${latestLog.status}\``;
    } else {
      answer = "No meter readings recorded yet for your flat.";
    }
  } else {
    answer = "I am your **AquaFlow Smart Assistant**! 😊 Ask me about your **bills, meter readings, payment due dates, or water saving tips**!";
  }

  res.json({
    answer,
    actions: [
      { label: "💳 My Bills", action: "/bills" },
      { label: "📊 Usage History", action: "/my-usage" },
      { label: "💡 Water Saving Tips", action: "/water-tips" }
    ]
  });
}
