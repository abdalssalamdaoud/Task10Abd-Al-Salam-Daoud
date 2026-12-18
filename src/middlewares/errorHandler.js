const multer = require("multer");

const errorHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);

    let status = err.status || 500;
    let message = err.message;

    if (err instanceof multer.MulterError) {
        status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        if (err.code === "LIMIT_FILE_SIZE") message = "حجم الملف أكبر من 5MB";
    } else if (err.name === "CastError") {
        status = 400;
        message = "Invalid id";
    } else if (err.name === "ValidationError") {
        status = 400;
    }

    if (status >= 500) {
        console.error(err);
        message = "Server Error";
    }

    res.status(status).json({ message });
};

module.exports = errorHandler;
