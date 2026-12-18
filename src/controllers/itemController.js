const Item = require("../models/Item");
const { uploadBuffer, destroyFile } = require("../config/cloudinary");
const { getQuote, sendUploadEmail } = require("../services/integrationService");


const fail = (status, message) => {
    const err = new Error(message);
    err.status = status;
    return err;
};

const clean = (value, max) => String(value ?? "").trim().slice(0, max);

const findItem = async (id) => {
    const item = await Item.findById(id);
    if (!item) throw fail(404, "Item Not Found");
    return item;
};
const emit = (req, event, payload) => req.app.get("io").emit(event, payload);

class ItemController {
    getAll = async (req, res) => {
        const items = await Item.find().sort({ createdAt: -1 });
        res.json({ message: "Fetched all items", data: items });
    };

    getOne = async (req, res) => {
        const item = await findItem(req.params.id);
        res.json({ message: "Fetched item", data: item });
    };

    create = async (req, res) => {
        const title = clean(req.body.title, 100);
        if (!title) throw fail(400, "العنوان مطلوب");
        if (!req.file) throw fail(400, "الملف مطلوب");

        const uploaded = await uploadBuffer(req.file.buffer);

        let item;
        try {
            const [quote, emailSent] = await Promise.all([
                getQuote(),
                sendUploadEmail({ title, fileUrl: uploaded.secure_url })
            ]);

            item = await Item.create({
                title,
                description: clean(req.body.description, 500),
                author: clean(req.body.author, 30) || "مجهول",
                fileUrl: uploaded.secure_url,
                publicId: uploaded.public_id,
                resourceType: uploaded.resource_type,
                mimeType: req.file.mimetype,
                extraData: { quote, emailSent }
            });
        } catch (err) {
            await destroyFile(uploaded.public_id, uploaded.resource_type).catch(() => {});
            throw err;
        }

        emit(req, "item_created", item); 
        res.status(201).json({ message: "Item created", data: item });
    };

    update = async (req, res) => {
        const item = await findItem(req.params.id);

        if (req.body.title !== undefined) {
            const title = clean(req.body.title, 100);
            if (!title) throw fail(400, "العنوان مطلوب");
            item.title = title;
        }
        if (req.body.description !== undefined) item.description = clean(req.body.description, 500);

        let oldFile = null;
        let uploaded = null;

        if (req.file) {
            uploaded = await uploadBuffer(req.file.buffer);
            oldFile = { publicId: item.publicId, resourceType: item.resourceType };

            item.fileUrl = uploaded.secure_url;
            item.publicId = uploaded.public_id;
            item.resourceType = uploaded.resource_type;
            item.mimeType = req.file.mimetype;
        }

        try {
            await item.save();
        } catch (err) {
            if (uploaded) await destroyFile(uploaded.public_id, uploaded.resource_type).catch(() => {});
            throw err;
        }

        if (oldFile) await destroyFile(oldFile.publicId, oldFile.resourceType).catch((e) => console.log("Old file cleanup failed:", e.message));

        emit(req, "item_updated", item);
        res.json({ message: "Item updated", data: item });
    };

    like = async (req, res) => {
        const item = await Item.findByIdAndUpdate(req.params.id, { $inc: { likes: 1 } }, { new: true });
        if (!item) throw fail(404, "Item Not Found");

        emit(req, "item_liked", { _id: item._id, likes: item.likes });
        res.json({ message: "Liked", data: { _id: item._id, likes: item.likes } });
    };

    remove = async (req, res) => {
        const item = await findItem(req.params.id);

        await destroyFile(item.publicId, item.resourceType);
        await item.deleteOne();

        emit(req, "item_deleted", { _id: item._id });
        res.json({ message: "Item deleted" });
    };
}
module.exports = new ItemController();
