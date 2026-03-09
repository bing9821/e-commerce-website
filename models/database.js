// models/database.js
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Safety check for MongoDB URI
    if (!process.env.MONGODB_URI) {
      console.error("FATAL ERROR: The MONGODB_URI variable was not found in your environment.");
      console.error("Please ensure the .env file is in the correct location and is being loaded.");
      process.exit(1);
    }

    console.log("--- My app is trying to connect with this URI: ---", process.env.MONGODB_URI);
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    
    // This line will ONLY run if the connection was successful
    console.log("✅ MongoDB connected successfully.");

  } catch (err) {
    // This block will run if there is any error during connection
    console.error("❌❌❌ MongoDB Connection Error Below: ❌❌❌");
    console.error(err);
    
    // Exit the process with failure code
    process.exit(1); 
  }
};

// Register models
require('./user.model.js');
require('./product.model.js');

module.exports = connectDB; 

/*
server.js starts the Express server and connects to the database using database.js.
server.js uses product.controller.js to handle requests (like adding or editing a product).
product.controller.js uses product.model.js to read/write product data in MongoDB.
server.js serves web pages using .hbs files (templates).*/

/*A. How the Data Gets Stored (The Magic of the Back-end):

1.You Fill the Form: You enter "Super Glow" and "$34" into the form in your browser.
2.You Click Submit: The browser packages this data and sends it to the server at the URL specified in the form's action attribute (/product).
3.The Controller Listens: Your product.controller.js is running on the server. It has a route that is specifically listening for POST requests to /product.
4.The Controller Acts: The controller receives the incoming data (req.body). It then calls a function to either create a new product or update an existing one.
5.Mongoose Translates: The controller tells Mongoose (your database helper), "Please save a product with this name and price."
6.The Database Stores: Mongoose translates this command into a language that the MongoDB database understands. The MongoDB program, which is running silently in the background on your server, takes the data and stores it permanently.
7.Redirection: After saving, the controller tells the browser, "Okay, I'm done. Now please go to the /product/list page," which is why you see the updated list after submitting.
*/

