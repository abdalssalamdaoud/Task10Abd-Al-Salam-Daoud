const cloudinary = require("cloudinary").v2;

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    console.log("Warning: Cloudinary keys are missing in .env, uploads will fail");
}

const uploadBuffer = (buffer) =>
    new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: "droplive", resource_type: "auto" },
        (err, result) => (err ? reject(err) : resolve(result))
        );
        stream.end(buffer);
    });

const destroyFile = (publicId, resourceType = "image") =>
    cloudinary.uploader.destroy(publicId, { resource_type: resourceType });

module.exports = { uploadBuffer, destroyFile };
