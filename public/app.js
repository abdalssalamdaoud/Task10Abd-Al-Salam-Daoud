const $ = (id) => document.getElementById(id);
const MAX_SIZE = 5 * 1024 * 1024; // نفس حد السيرفر
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

const state = { name: localStorage.getItem("name") || "", file: null, editingId: null };
let socket;

// اسم قصير يظهر بالبطاقة حسب نوع المستند
const docLabel = (mime) => (mime === "application/pdf" ? "PDF" : mime === "text/plain" ? "TXT" : "DOCX");

// نبني العناصر بـ textContent ولا نستخدم innerHTML أبداً (حماية من XSS)
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").classList.remove("show"), 3000);
}

// طلب API واحد لكل الاستدعاءات: يرمي خطأ برسالة السيرفر
async function api(path, options = {}) {
  const res = await fetch(`/api/items${path}`, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message || "حدث خطأ");
  return body;
}

const timeOf = (date) => new Date(date || Date.now()).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" });
const scrollDown = () => { $("feed").scrollTop = $("feed").scrollHeight; };

/* ---------- الاسم ---------- */
function setName(name) {
  state.name = name;
  localStorage.setItem("name", name);
  $("me").textContent = name;
  $("meAvatar").textContent = name.charAt(0).toUpperCase();
}

$("nameDialog").addEventListener("cancel", (e) => e.preventDefault()); // ما نسمح بإغلاقها بدون اسم
$("nameForm").onsubmit = () => {
  setName($("nameInput").value.trim());
  start();
};
$("rename").onclick = () => { $("nameInput").value = state.name; $("nameDialog").showModal(); };

/* ---------- رسم عنصر ---------- */
function itemNode(item) {
  const box = el("article", `msg item ${item.author === state.name ? "mine" : "other"}`);
  box.dataset.id = item._id;
  box.append(el("span", "who", item.author));

  // الرابط لازم يكون https حتى ما ندخل روابط غريبة
  const safeUrl = String(item.fileUrl).startsWith("https://") ? item.fileUrl : "#";

  if (item.mimeType.startsWith("image/")) {
    const link = el("a");
    link.href = safeUrl; link.target = "_blank"; link.rel = "noopener";
    const img = el("img");
    img.src = safeUrl; img.alt = item.title; img.loading = "lazy";
    link.append(img);
    box.append(link);
  } else {
    const doc = el("a", "doc");
    doc.href = safeUrl; doc.target = "_blank"; doc.rel = "noopener";
    doc.append(el("b", "", docLabel(item.mimeType)), el("span", "", "فتح الملف"));
    box.append(doc);
  }

  box.append(el("h4", "", item.title));
  if (item.description) box.append(el("p", "", item.description));

  // نتيجة التكامل: الاقتباس من الـ API العام وحالة الإيميل
  const extra = item.extraData || {};
  if (extra.quote) {
    const q = el("div", "quote", `“${extra.quote.text}”`);
    q.dir = "auto"; // الاقتباس غالباً إنكليزي
    q.append(el("span", "", `— ${extra.quote.author}`));
    box.append(q);
  }
  if (extra.emailSent) box.append(el("span", "tag", "تم إرسال إشعار بالبريد"));

  const foot = el("div", "foot");
  const likes = el("button", "like", `♥ ${item.likes}`);
  likes.onclick = () => api(`/${item._id}/like`, { method: "PATCH" }).catch((e) => toast(e.message));
  const edit = el("button", "", "تعديل");
  edit.onclick = () => openEdit(item);
  const del = el("button", "", "حذف");
  del.onclick = () => removeItem(item);
  foot.append(likes, edit, del, el("time", "", timeOf(item.createdAt)));
  box.append(foot);
  return box;
}

const findNode = (id) => $("feed").querySelector(`[data-id="${CSS.escape(id)}"]`);

function addSystem(text) {
  $("feed").append(el("div", "msg system", text));
  scrollDown();
}

/* ---------- العمليات ---------- */
async function loadItems() {
  const { data } = await api("");
  $("feed").replaceChildren(...data.reverse().map(itemNode)); // السيرفر بيرجع الأحدث أول، ونحن بدنا الأقدم فوق
  if (!data.length) addSystem("لا توجد ملفات بعد، اضغط 📎 لرفع أول ملف");
  scrollDown();
}

async function removeItem(item) {
  if (!confirm(`هل تريد حذف "${item.title}"؟`)) return;
  try {
    await api(`/${item._id}`, { method: "DELETE" });
    findNode(item._id)?.remove();
  } catch (err) { toast(err.message); }
}

/* التعديل */
function openEdit(item) {
  state.editingId = item._id;
  $("editTitle").value = item.title;
  $("editDesc").value = item.description || "";
  $("editFile").value = "";
  $("editDialog").showModal();
}
$("cancelEdit").onclick = () => $("editDialog").close();
$("editForm").onsubmit = async () => {
  const form = new FormData();
  form.append("title", $("editTitle").value);
  form.append("description", $("editDesc").value);
  const file = $("editFile").files[0];
  if (file) {
    const problem = checkFile(file);
    if (problem) return toast(problem);
    form.append("file", file);
  }
  try {
    await api(`/${state.editingId}`, { method: "PUT", body: form });
    toast("تم التعديل");
  } catch (err) { toast(err.message); }
};

/* الرفع */
function checkFile(file) {
  if (!ALLOWED.includes(file.type)) return "نوع الملف غير مسموح";
  if (file.size > MAX_SIZE) return "حجم الملف أكبر من 5MB";
  return "";
}

function pickFile(file) {
  if (!file) return;
  const problem = checkFile(file);
  if (problem) return toast(problem);
  state.file = file;
  $("fileLabel").textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
  $("titleInput").value = file.name.replace(/\.[^.]+$/, ""); // العنوان المقترح: اسم الملف بدون الامتداد
  $("descInput").value = "";
  $("attachPanel").hidden = false;
  $("titleInput").focus();
}

function closePanel() {
  state.file = null;
  $("fileInput").value = "";
  $("attachPanel").hidden = true;
  $("progress").hidden = true;
}

$("fileInput").onchange = (e) => pickFile(e.target.files[0]);
$("cancelAttach").onclick = closePanel;

// الرفع بـ XMLHttpRequest لأنه يعطي نسبة التقدم (fetch ما بيعطيها)
$("attachPanel").onsubmit = (e) => {
  e.preventDefault();
  const form = new FormData(); // FormData مثل ما طلب التاسك
  form.append("file", state.file);
  form.append("title", $("titleInput").value);
  form.append("description", $("descInput").value);
  form.append("author", state.name);

  const xhr = new XMLHttpRequest();
  xhr.open("POST", "/api/items");
  $("sendFile").disabled = true;
  $("progress").hidden = false;
  xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) $("progress").value = (ev.loaded / ev.total) * 100; };
  xhr.onloadend = () => {
    $("sendFile").disabled = false;
    if (xhr.status === 201) return closePanel();
    $("progress").hidden = true;
    let message = "فشل الرفع";
    try { message = JSON.parse(xhr.responseText).message; } catch {}
    toast(message);
  };
  xhr.send(form);
};

// السحب والإفلات فوق الغرفة
["dragenter", "dragover"].forEach((n) => $("room").addEventListener(n, (e) => { e.preventDefault(); $("room").classList.add("over"); }));
["dragleave", "drop"].forEach((n) => $("room").addEventListener(n, (e) => { e.preventDefault(); $("room").classList.remove("over"); }));
$("room").addEventListener("drop", (e) => pickFile(e.dataTransfer.files[0]));

/* ---------- الوقت الحقيقي ---------- */
function connectSocket() {
  socket = io({ auth: { name: state.name } });

  socket.on("connect", () => { $("status").textContent = "متصل"; });
  socket.on("disconnect", () => { $("status").textContent = "انقطع الاتصال، تتم إعادة المحاولة..."; });

  // عدد المتصلين وأسماؤهم (online_users)
  socket.on("online_users", ({ count, users }) => {
    $("onlineCount").textContent = count;
    $("status").textContent = `${count} متصل الآن`;
    $("onlineList").replaceChildren(...users.map((name) => {
      const row = el("div", `contact ${name === state.name ? "me" : ""}`);
      row.append(el("div", "avatar", name.charAt(0).toUpperCase()), el("span", "", name));
      return row;
    }));
  });

  // ملف جديد (item_created)
  socket.on("item_created", (item) => {
    if (findNode(item._id)) return;
    $("feed").querySelector(".msg.system")?.remove(); // نشيل رسالة "لا توجد ملفات"
    $("feed").append(itemNode(item));
    scrollDown();
  });

  // تعديل: منستبدل العنصر القديم بالجديد
  socket.on("item_updated", (item) => findNode(item._id)?.replaceWith(itemNode(item)));

  // حذف (item_deleted)
  socket.on("item_deleted", ({ _id }) => findNode(_id)?.remove());

  socket.on("item_liked", ({ _id, likes }) => {
    const button = findNode(_id)?.querySelector(".like");
    if (button) button.textContent = `♥ ${likes}`;
  });

  // رسائل المحادثة
  socket.on("chat_message", ({ from, user, text, at }) => {
    const msg = el("div", `msg ${from === socket.id ? "mine" : "other"}`);
    msg.append(el("span", "who", user), document.createTextNode(text), el("div", "foot"));
    msg.lastChild.append(el("time", "", timeOf(at)));
    $("feed").append(msg);
    scrollDown();
  });
}

$("chatForm").onsubmit = (e) => {
  e.preventDefault();
  const text = $("chatInput").value;
  if (!text.trim()) return;
  socket.emit("chat_message", text, (res) => {
    if (res.ok) $("chatInput").value = "";
    else toast(res.error);
  });
};

$("openSide").onclick = () => $("side").classList.add("open");
$("onlineList").onclick = () => $("side").classList.remove("open");

/* ---------- التشغيل ---------- */
function start() {
  if (socket) socket.disconnect(); // إذا غيّر الاسم منعيد الاتصال
  connectSocket();
  loadItems().catch((err) => toast(err.message));
}

if (state.name) { setName(state.name); start(); }
else $("nameDialog").showModal();
