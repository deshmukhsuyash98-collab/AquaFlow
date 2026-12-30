const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/supportTicketController');

router.post('/create', ticketController.createTicket);
router.get('/', ticketController.getTickets);
router.get('/:id', ticketController.getTicketById);
router.post('/:id/reply', ticketController.addReply);
router.put('/:id/escalate', ticketController.escalateTicket);
router.put('/:id/status', ticketController.updateStatus);
router.delete('/:id', ticketController.deleteTicket);

module.exports = router;
