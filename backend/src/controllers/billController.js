const crypto = require('crypto');
const Razorpay = require('razorpay');
const { Bill, User, Notification, WaterUsageLog, Household } = require('../models');
const { Op } = require('sequelize');
const paymentReminderService = require('../services/paymentReminderService');

// Helper to update late fee and overdue status
function updateLateFeeAndStatus(bill) {
  if (bill.status === 'PAID') return;

  const today = new Date();
  const due = new Date(bill.dueDate);

  if (today > due) {
    bill.status = 'OVERDUE';

    // Calculate months overdue
    const diffMonths = (today.getFullYear() - due.getFullYear()) * 12 + (today.getMonth() - due.getMonth());
    const months = Math.max(1, diffMonths);
    bill.monthsOverdue = months;

    const rate = bill.lateFeePerMonth || 0.0;
    bill.lateFeeAmount = Math.round(months * rate * 100) / 100;
  }
}

// 1. POST: Create single bill
exports.createBill = async (req, res) => {
  try {
    const billData = req.body;
    if (!billData.generatedDate) {
      billData.generatedDate = new Date().toISOString().split('T')[0];
    }
    if (!billData.status) billData.status = 'UNPAID';

    const bill = await Bill.create(billData);
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 2. POST: Batch create bills
exports.createBatchBills = async (req, res) => {
  try {
    const billsList = req.body;
    const created = await Bill.bulkCreate(billsList);
    res.json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 3. POST: Recalculate bill
exports.recalculateBill = async (req, res) => {
  try {
    const { id } = req.params;
    const bill = await Bill.findByPk(id);
    if (!bill) return res.status(404).send("Bill not found");

    updateLateFeeAndStatus(bill);
    await bill.save();
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 4. GET: All bills
exports.getAllBills = async (req, res) => {
  try {
    const bills = await Bill.findAll({
      order: [['dueDate', 'DESC']]
    });
    bills.forEach(updateLateFeeAndStatus);
    res.json(bills);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 5. GET: Bills by household
exports.getBillsByHousehold = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const bills = await Bill.findAll({
      where: { houseNumber },
      order: [['dueDate', 'DESC']]
    });
    bills.forEach(updateLateFeeAndStatus);
    res.json(bills);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 6. GET: Bills by status
exports.getBillsByStatus = async (req, res) => {
  try {
    const { status } = req.params;
    const bills = await Bill.findAll({
      where: { status: status.toUpperCase() },
      order: [['dueDate', 'DESC']]
    });
    bills.forEach(updateLateFeeAndStatus);
    res.json(bills);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 7. GET: Bills by cycle
exports.getBillsByCycle = async (req, res) => {
  try {
    const { billingCycleId } = req.params;
    const bills = await Bill.findAll({
      where: { billingCycleId },
      order: [['dueDate', 'DESC']]
    });
    bills.forEach(updateLateFeeAndStatus);
    res.json(bills);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 8. GET: Bills by block
exports.getBillsByBlock = async (req, res) => {
  try {
    const { apartmentBlock } = req.params;
    const bills = await Bill.findAll({
      where: { apartmentBlock },
      order: [['dueDate', 'DESC']]
    });
    bills.forEach(updateLateFeeAndStatus);
    res.json(bills);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 9. GET: Unpaid total for household
exports.getHouseholdUnpaidTotal = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const bills = await Bill.findAll({
      where: {
        houseNumber,
        status: { [Op.in]: ['UNPAID', 'OVERDUE'] }
      }
    });

    let total = 0.0;
    for (const b of bills) {
      updateLateFeeAndStatus(b);
      total += (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0);
    }

    res.json({ houseNumber, unpaidTotal: Math.round(total * 100) / 100 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 10. POST: Generate ad-hoc bill
exports.generateAdHocBill = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const { startDate, endDate, billingPeriod } = req.body;

    const user = await User.findOne({ where: { houseNumber } });
    const block = user ? user.apartmentBlock : 'Block A';

    const logs = await WaterUsageLog.findAll({
      where: {
        houseNumber,
        readingDate: { [Op.between]: [startDate, endDate] }
      }
    });

    const liters = logs.reduce((sum, l) => sum + (Number(l.readingLiters) || 0), 0);
    const rate = user && user.waterRatePerLiter ? user.waterRatePerLiter : 0.05;
    const amount = Math.round(liters * rate * 100) / 100;

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 20);

    const bill = await Bill.create({
      houseNumber,
      apartmentBlock: block,
      amount,
      baseCharge: amount,
      consumptionLiters: liters,
      dueDate: dueDate.toISOString().split('T')[0],
      generatedDate: new Date().toISOString().split('T')[0],
      status: 'UNPAID',
      billingPeriod: billingPeriod || 'Ad-Hoc',
      meterId: user ? user.meterId : null
    });

    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 11. PUT: Update bill status
exports.updateBillStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const bill = await Bill.findByPk(id);
    if (!bill) return res.status(404).send("Bill not found");

    bill.status = status.toUpperCase();
    await bill.save();
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 12. POST: Mark paid
exports.markPaid = async (req, res) => {
  try {
    const { id } = req.params;
    const bill = await Bill.findByPk(id);
    if (!bill) return res.status(404).send("Bill not found");

    bill.status = 'PAID';
    await bill.save();
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 13. GET single bill
exports.getBillById = async (req, res) => {
  try {
    const { id } = req.params;
    const bill = await Bill.findByPk(id);
    if (!bill) return res.status(404).send("Bill not found");
    updateLateFeeAndStatus(bill);
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 14. PUT update bill
exports.updateBill = async (req, res) => {
  try {
    const { id } = req.params;
    const bill = await Bill.findByPk(id);
    if (!bill) return res.status(404).send("Bill not found");

    Object.assign(bill, req.body);
    await bill.save();
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 15. DELETE bill
exports.deleteBill = async (req, res) => {
  try {
    const { id } = req.params;
    await Bill.destroy({ where: { id } });
    res.send("Bill deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 16. Reminders check
exports.remindersCheck = async (req, res) => {
  try {
    const result = await paymentReminderService.checkAndNotifyUnpaidBills();
    res.json({ message: "Global scan completed. Community admins have been alerted.", details: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 17. Send reminder to resident
exports.sendReminder = async (req, res) => {
  try {
    const { houseNumber, apartmentBlock } = req.query;
    await paymentReminderService.sendReminderToResident(houseNumber, apartmentBlock);
    res.send(`Reminder sent to resident of house ${houseNumber}`);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 18. Send reminders to all unpaid
exports.sendRemindersAll = async (req, res) => {
  try {
    const { apartmentBlock } = req.query;
    await paymentReminderService.sendRemindersToAllUnpaidInBlock(apartmentBlock);
    res.send(`Reminders successfully dispatched to all unpaid households in block ${apartmentBlock}`);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 19. POST: Create Razorpay Order
exports.createRazorpayOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const bill = await Bill.findByPk(id);
    if (!bill) return res.status(404).send(`Bill not found with ID: ${id}`);

    updateLateFeeAndStatus(bill);
    const totalPayable = (Number(bill.amount) || 0) + (Number(bill.lateFeeAmount) || 0);

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      // Mock / Dev mode fallback for seamless testing
      return res.json({
        orderId: `order_mock_${Date.now()}`,
        amount: Math.round(totalPayable * 100),
        currency: 'INR',
        keyId: 'rzp_test_mockKey123'
      });
    }

    const instance = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const options = {
      amount: Math.round(totalPayable * 100),
      currency: 'INR',
      receipt: `rcpt_${bill.id}`
    };

    const order = await instance.orders.create(options);
    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: keyId
    });
  } catch (err) {
    console.error('Razorpay order creation error:', err);
    res.status(500).send(`Error creating Razorpay order: ${err.message}`);
  }
};

// 20. POST: Verify Razorpay Payment
exports.verifyRazorpayPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const bill = await Bill.findByPk(id);
    if (!bill) return res.status(404).send(`Bill not found with ID: ${id}`);

    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (keySecret) {
      const generated_signature = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (generated_signature !== razorpay_signature) {
        return res.status(400).send("Payment signature verification failed.");
      }
    }

    bill.status = 'PAID';
    await bill.save();

    res.json({ message: "Payment verified successfully. Bill marked as PAID.", bill });
  } catch (err) {
    console.error('Payment verification error:', err);
    res.status(500).send(`Payment verification failed: ${err.message}`);
  }
};
