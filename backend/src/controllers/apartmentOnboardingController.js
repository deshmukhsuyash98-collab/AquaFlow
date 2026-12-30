const { Apartment, Household } = require('../models');

// 1. Create apartment
exports.createApartment = async (req, res) => {
  try {
    const { name, address } = req.body;
    const apartment = await Apartment.create({ name, address });
    res.json(apartment);
  } catch (err) {
    console.error('Error creating apartment:', err);
    res.status(500).json({ error: err.message });
  }
};

// 2. GET all apartments
exports.getAllApartments = async (req, res) => {
  try {
    const apartments = await Apartment.findAll({
      include: [{ model: Household, as: 'households' }]
    });
    res.json(apartments);
  } catch (err) {
    console.error('Error getting apartments:', err);
    res.status(500).json({ error: err.message });
  }
};

// 3. GET apartment by ID
exports.getApartmentById = async (req, res) => {
  try {
    const { id } = req.params;
    const apt = await Apartment.findByPk(id, {
      include: [{ model: Household, as: 'households' }]
    });
    if (!apt) return res.status(404).json({ error: 'Apartment not found' });
    res.json(apt);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 4. UPDATE apartment
exports.updateApartment = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address } = req.body;
    const apt = await Apartment.findByPk(id);
    if (!apt) return res.status(404).json({ error: 'Apartment not found' });
    if (name) apt.name = name;
    if (address) apt.address = address;
    await apt.save();
    res.json(apt);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 5. DELETE apartment
exports.deleteApartment = async (req, res) => {
  try {
    const { id } = req.params;
    await Apartment.destroy({ where: { id } });
    res.send("Apartment deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 6. Register household under apartment
exports.registerHousehold = async (req, res) => {
  try {
    const { apartmentId } = req.params;
    const { houseNumber, block, flatSizeSqft, occupancy } = req.body;

    const existing = await Household.findOne({ where: { houseNumber } });
    if (existing) {
      return res.status(400).send(`House Number already exists: ${houseNumber}`);
    }

    const apt = await Apartment.findByPk(apartmentId);
    if (!apt) return res.status(404).send("Apartment not found");

    const household = await Household.create({
      houseNumber,
      block,
      flatSizeSqft: flatSizeSqft || 1000.0,
      occupancy: occupancy || 1,
      apartmentId: apt.id
    });

    res.json(household);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 7. List all households
exports.getAllHouseholds = async (req, res) => {
  try {
    const households = await Household.findAll();
    res.json(households);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 8. Get households by block
exports.getHouseholdsByBlock = async (req, res) => {
  try {
    const { block } = req.params;
    const households = await Household.findAll({ where: { block } });
    res.json(households);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 9. Get household by houseNumber
exports.getHouseholdById = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const household = await Household.findOne({ where: { houseNumber } });
    if (!household) return res.status(404).send(`Household not found: ${houseNumber}`);
    res.json(household);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 10. Update household details
exports.updateHousehold = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const { block, flatSizeSqft, occupancy } = req.body;
    const household = await Household.findOne({ where: { houseNumber } });
    if (!household) return res.status(404).send(`Household not found: ${houseNumber}`);

    if (block) household.block = block;
    if (flatSizeSqft != null) household.flatSizeSqft = flatSizeSqft;
    if (occupancy != null) household.occupancy = occupancy;
    await household.save();

    res.json(household);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 11. Delete household
exports.deleteHousehold = async (req, res) => {
  try {
    const { id } = req.params;
    await Household.destroy({ where: { id } });
    res.send("Household deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
