const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    author: { type: String, trim: true, maxlength: 30, default: "مجهول" },

    fileUrl: { type: String, required: true },   
    publicId: { type: String, required: true },  
    resourceType: { type: String, default: "image" },
    mimeType: { type: String, default: "" },
    likes: { type: Number, default: 0 },

    extraData: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

module.exports = mongoose.model("Item", itemSchema);
