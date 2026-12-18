const axios = require("axios");
const { Resend } = require("resend");

const getQuote = async () => {
    try {
        const { data } = await axios.get("https://dummyjson.com/quotes/random", { timeout: 4000 });
        return { text: data.quote, author: data.author };
    } catch (err) {
        console.log("Quote API failed:", err.message);
        return null;
    }
};

const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sendUploadEmail = async ({ title, fileUrl }) => {
    const { RESEND_API_KEY, NOTIFY_EMAIL, MAIL_FROM } = process.env;
    if (!RESEND_API_KEY || !NOTIFY_EMAIL) return false;

    try {
        const resend = new Resend(RESEND_API_KEY);
        const { error } = await resend.emails.send({
            from: MAIL_FROM || "DropLive <onboarding@resend.dev>",
            to: [NOTIFY_EMAIL],
            subject: `ملف جديد: ${title}`,
            html: `<p>تم رفع ملف جديد: <b>${escapeHtml(title)}</b></p><p><a href="${fileUrl}">فتح الملف</a></p>`
        });

        if (error) throw new Error(error.message);
        return true;
    } catch (err) {
        console.log("Resend failed:", err.message);
        return false;
    }
};

module.exports = { getQuote, sendUploadEmail };
