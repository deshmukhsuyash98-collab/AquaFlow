const { SupportTicket, TicketReply, User, Notification } = require('../models');
const { Op } = require('sequelize');

// 1. POST: Create support ticket
exports.createTicket = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      priority,
      createdByRole,
      createdByName,
      createdByEmail,
      houseNumber,
      colonyName,
      apartmentBlock,
      screenshotUrl,
      userId
    } = req.body;

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const ticketNumber = `TICK-${randomSuffix}`;

    const ticket = await SupportTicket.create({
      ticketNumber,
      title,
      description,
      category: category || 'OTHER',
      priority: priority || 'MEDIUM',
      status: 'OPEN',
      createdByRole: createdByRole || 'ROLE_RESIDENT',
      createdByName,
      createdByEmail,
      houseNumber,
      colonyName,
      apartmentBlock,
      screenshotUrl,
      userId: userId || null,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    // Notify appropriate admin
    if (apartmentBlock) {
      const communityAdmins = await User.findAll({
        where: {
          role: 'ROLE_COMMUNITY_ADMIN',
          apartmentBlock
        }
      });
      for (const ca of communityAdmins) {
        await Notification.create({
          username: ca.username,
          type: 'NEW_TICKET',
          title: `New Support Ticket [${ticketNumber}]`,
          message: `${createdByName || 'Resident'} (${houseNumber || ''}) submitted ticket: "${title}"`,
          referenceId: ticket.id,
          referenceType: 'SUPPORT_TICKET',
          isRead: false,
          createdAt: new Date()
        });
      }
    }

    res.json(ticket);
  } catch (err) {
    console.error('Error creating ticket:', err);
    res.status(500).json({ error: err.message });
  }
};

// 2. GET tickets
exports.getTickets = async (req, res) => {
  try {
    const { callerRole, callerUsername, callerBlock } = req.query;

    const whereClause = {};

    if (callerRole && callerRole.toUpperCase() === 'ROLE_RESIDENT') {
      if (callerUsername) whereClause.createdByName = callerUsername;
    } else if (callerRole && callerRole.toUpperCase() === 'ROLE_COMMUNITY_ADMIN') {
      if (callerBlock) whereClause.apartmentBlock = callerBlock;
    } else if (callerRole && callerRole.toUpperCase() === 'ROLE_ADMIN') {
      // Super admin sees all, or escalated ones
    }

    const tickets = await SupportTicket.findAll({
      where: whereClause,
      include: [{ model: TicketReply, as: 'replies' }],
      order: [['createdAt', 'DESC']]
    });

    res.json(tickets);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 3. GET ticket by ID
exports.getTicketById = async (req, res) => {
  try {
    const { id } = req.params;
    const ticket = await SupportTicket.findByPk(id, {
      include: [{ model: TicketReply, as: 'replies' }]
    });
    if (!ticket) return res.status(404).send("Ticket not found");
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 4. POST: Add reply to ticket
exports.addReply = async (req, res) => {
  try {
    const { id } = req.params;
    const { senderName, senderRole, senderEmail, message } = req.body;

    const ticket = await SupportTicket.findByPk(id);
    if (!ticket) return res.status(404).send("Ticket not found");

    const reply = await TicketReply.create({
      ticketId: ticket.id,
      senderName,
      senderRole: senderRole || 'ROLE_RESIDENT',
      senderEmail,
      message,
      createdAt: new Date()
    });

    ticket.updatedAt = new Date();
    await ticket.save();

    res.json(reply);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 5. PUT: Escalate ticket
exports.escalateTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { escalatedByName, escalationReason } = req.body;

    const ticket = await SupportTicket.findByPk(id);
    if (!ticket) return res.status(404).send("Ticket not found");

    ticket.status = 'ESCALATED_TO_SUPER_ADMIN';
    ticket.escalatedToSuperAdmin = true;
    ticket.escalatedByName = escalatedByName;
    ticket.escalationReason = escalationReason;
    ticket.updatedAt = new Date();
    await ticket.save();

    // Notify Super Admin
    await Notification.create({
      username: 'suyash',
      type: 'TICKET_ESCALATED',
      title: `Ticket Escalated [${ticket.ticketNumber}]`,
      message: `Ticket "${ticket.title}" from block ${ticket.apartmentBlock} has been escalated by ${escalatedByName}.`,
      referenceId: ticket.id,
      referenceType: 'SUPPORT_TICKET',
      isRead: false,
      createdAt: new Date()
    });

    res.json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 6. PUT: Update ticket status
exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const ticket = await SupportTicket.findByPk(id);
    if (!ticket) return res.status(404).send("Ticket not found");

    ticket.status = status;
    ticket.updatedAt = new Date();
    if (status === 'RESOLVED') {
      ticket.resolvedAt = new Date();
    }
    await ticket.save();

    res.json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 7. DELETE ticket
exports.deleteTicket = async (req, res) => {
  try {
    const { id } = req.params;
    await SupportTicket.destroy({ where: { id } });
    res.send("Ticket deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
