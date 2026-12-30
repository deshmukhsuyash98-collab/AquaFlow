const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const UserDocument = sequelize.define('UserDocument', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false
  },
  documentType: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'document_type'
  },
  fileName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'file_name'
  },
  fileType: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'file_type'
  },
  fileContent: {
    type: DataTypes.BLOB('long'),
    allowNull: true,
    field: 'file_content'
  }
}, {
  tableName: 'user_documents',
  timestamps: false
});

module.exports = UserDocument;
