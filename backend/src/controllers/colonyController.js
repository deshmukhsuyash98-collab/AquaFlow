const { Colony, Building, User, Invitation, Apartment, WaterUsageLog, Bill, BillingCycle } = require('../models');
const { Op } = require('sequelize');

// Public: GET all colonies
exports.getAllColoniesPublic = async (req, res) => {
  try {
    const colonies = await Colony.findAll({
      include: [{ model: Building, as: 'buildings' }]
    });
    res.json(colonies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Public: GET buildings for colony (filtering out assigned ones)
exports.getBuildingsByColonyPublic = async (req, res) => {
  try {
    const { colonyId } = req.params;
    const colony = await Colony.findByPk(colonyId);
    if (!colony) return res.status(404).send(`Colony not found with ID: ${colonyId}`);

    const allBuildings = await Building.findAll({ where: { colonyId } });
    const communityAdmins = await User.findAll({ where: { role: 'ROLE_COMMUNITY_ADMIN' } });

    const unassignedBuildings = allBuildings.filter(b => {
      return !communityAdmins.some(admin => 
        admin.colonyName && admin.apartmentBlock &&
        colony.colonyName.toLowerCase() === admin.colonyName.toLowerCase() &&
        b.buildingName.toLowerCase() === admin.apartmentBlock.toLowerCase()
      );
    });

    res.json(unassignedBuildings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: GET all colonies with buildings
exports.getAllColonies = async (req, res) => {
  try {
    const colonies = await Colony.findAll({
      include: [{ model: Building, as: 'buildings' }]
    });
    res.json(colonies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: POST create colony
exports.createColony = async (req, res) => {
  try {
    const { colonyName, address, buildings: buildingsString } = req.body;
    if (!colonyName || !colonyName.trim()) {
      return res.status(400).send("Colony name is required.");
    }

    const cleanName = colonyName.trim();
    const existing = await Colony.findOne({
      where: {
        colonyName: { [Op.like]: cleanName }
      }
    });
    if (existing) {
      return res.status(400).send("A colony with this name already exists.");
    }

    const savedColony = await Colony.create({
      colonyName: cleanName,
      address: address ? address.trim() : ''
    });

    if (buildingsString && buildingsString.trim()) {
      const bNames = buildingsString.split(',');
      for (const name of bNames) {
        if (name.trim()) {
          await Building.create({
            buildingName: name.trim(),
            colonyId: savedColony.id
          });
        }
      }
    }

    const fullColony = await Colony.findByPk(savedColony.id, {
      include: [{ model: Building, as: 'buildings' }]
    });

    res.json(fullColony);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: PUT update colony
exports.updateColony = async (req, res) => {
  try {
    const { id } = req.params;
    const { colonyName, address } = req.body;
    const colony = await Colony.findByPk(id);
    if (!colony) return res.status(404).send(`Colony not found with ID: ${id}`);

    const oldColonyName = colony.colonyName;
    let newColonyName = oldColonyName;

    if (colonyName && colonyName.trim()) {
      const cleanName = colonyName.trim();
      const existing = await Colony.findOne({
        where: {
          colonyName: { [Op.like]: cleanName },
          id: { [Op.ne]: id }
        }
      });
      if (existing) {
        return res.status(400).send("A colony with this name already exists.");
      }
      colony.colonyName = cleanName;
      newColonyName = cleanName;
    }
    if (address !== undefined) {
      colony.address = address ? address.trim() : '';
    }
    await colony.save();

    // Cascade colony/city name change to all associated users, invitations, and apartments
    if (newColonyName !== oldColonyName) {
      await User.update(
        { colonyName: newColonyName },
        { where: { colonyName: { [Op.like]: oldColonyName } } }
      );
      await Invitation.update(
        { colonyName: newColonyName },
        { where: { colonyName: { [Op.like]: oldColonyName } } }
      );
      await Apartment.update(
        { name: newColonyName },
        { where: { name: { [Op.like]: oldColonyName } } }
      );
    }

    res.json(colony);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: DELETE colony
exports.deleteColony = async (req, res) => {
  try {
    const { id } = req.params;
    const count = await Colony.destroy({ where: { id } });
    if (!count) return res.status(400).send("Colony not found.");
    res.send("Colony and all its buildings deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: POST add building
exports.addBuilding = async (req, res) => {
  try {
    const { colonyId } = req.params;
    const { buildingName } = req.body;
    if (!buildingName || !buildingName.trim()) {
      return res.status(400).send("Building name is required.");
    }

    const colony = await Colony.findByPk(colonyId);
    if (!colony) return res.status(404).send(`Colony not found with ID: ${colonyId}`);

    const existing = await Building.findOne({
      where: {
        colonyId,
        buildingName: { [Op.like]: buildingName.trim() }
      }
    });
    if (existing) {
      return res.status(400).send("A building with this name already exists in this colony.");
    }

    const building = await Building.create({
      buildingName: buildingName.trim(),
      colonyId
    });

    res.json(building);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: PUT update building
exports.updateBuilding = async (req, res) => {
  try {
    const { id } = req.params;
    const { buildingName } = req.body;
    const building = await Building.findByPk(id);
    if (!building) return res.status(404).send(`Building not found with ID: ${id}`);

    if (buildingName && buildingName.trim()) {
      const oldBuildingName = building.buildingName;
      const cleanBuildingName = buildingName.trim();
      building.buildingName = cleanBuildingName;
      await building.save();

      if (cleanBuildingName !== oldBuildingName) {
        await User.update(
          { apartmentBlock: cleanBuildingName },
          { where: { apartmentBlock: { [Op.like]: oldBuildingName } } }
        );
        await WaterUsageLog.update(
          { apartmentBlock: cleanBuildingName },
          { where: { apartmentBlock: { [Op.like]: oldBuildingName } } }
        );
        await Bill.update(
          { apartmentBlock: cleanBuildingName },
          { where: { apartmentBlock: { [Op.like]: oldBuildingName } } }
        );
        await BillingCycle.update(
          { apartmentBlock: cleanBuildingName },
          { where: { apartmentBlock: { [Op.like]: oldBuildingName } } }
        );
        await Invitation.update(
          { apartmentBlock: cleanBuildingName },
          { where: { apartmentBlock: { [Op.like]: oldBuildingName } } }
        );
      }
    }

    res.json(building);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: DELETE building
exports.deleteBuilding = async (req, res) => {
  try {
    const { id } = req.params;
    const count = await Building.destroy({ where: { id } });
    if (!count) return res.status(400).send("Building not found.");
    res.send("Building deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
