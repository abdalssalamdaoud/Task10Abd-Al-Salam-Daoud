const multer = require("multer");

const ALLOWED = [
    "image/jpeg", "image/png", "image/webp",
    "application/pdf", "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];

const upload = multer({
    storage: multer.memoryStorage(),                 
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }, 
    fileFilter: (req, file, cb) => {
        if (ALLOWED.includes(file.mimetype)) return cb(null, true);

        const err = new Error("نوع الملف غير مسموح (jpeg, png, webp, pdf, txt, docx)");
        err.status = 415;
        cb(err);
    }
});

module.exports = upload;
