const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

let sequelize;

const dialect = process.env.DB_DIALECT || 'sqlite';

if (dialect === 'sqlite') {
  const storagePath = process.env.DB_STORAGE 
    ? path.resolve(__dirname, '../../', process.env.DB_STORAGE)
    : path.resolve(__dirname, '../../aquaflow.sqlite');

  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: storagePath,
    logging: false
  });
} else if (process.env.DATABASE_URL) {
  // Support standard DATABASE_URL (convert jdbc: prefix if present)
  let dbUrl = process.env.DATABASE_URL;
  if (dbUrl.startsWith('jdbc:')) {
    dbUrl = dbUrl.replace(/^jdbc:/, '');
  }
  sequelize = new Sequelize(dbUrl, {
    dialect: dialect === 'mysql' ? 'mysql' : 'postgres',
    logging: false,
    dialectOptions: dialect === 'postgres' && process.env.NODE_ENV === 'production' ? {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    } : {}
  });
} else {
  const defaultUser = dialect === 'mysql' ? 'root' : 'postgres';
  const defaultPort = dialect === 'mysql' ? 3306 : 5432;

  sequelize = new Sequelize(
    process.env.DB_NAME || 'aquaflow',
    process.env.DB_USER || defaultUser,
    process.env.DB_PASSWORD || '',
    {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : defaultPort,
      dialect: dialect,
      logging: false,
      pool: {
        max: 10,
        min: 2,
        idle: 300000,
        acquire: 20000
      }
    }
  );
}

module.exports = sequelize;
