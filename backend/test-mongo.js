/*
 test-mongo.js
 Quick connection tester for MongoDB (mongoose). 
 Run: node test-mongo.js
*/
require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  try {
    console.log('Using MONGO_URI ->', process.env.MONGO_URI ? '[SET]' : '[NOT SET]');
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('MongoDB Connected Successfully!');
    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('MongoDB Connection Error:', (err && err.message) ? err.message : err);
    process.exit(1);
  }
})();
