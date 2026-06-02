const { default: makeWASocket, useMultiFileAuthState, delay, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');

// دالة التأخير اللحظي للسبام
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// إعداد قاعدة البيانات المحلية لحفظ البيانات عند الريستارت
const DB_FILE = './database.json';
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ protectionMode: false, allowedAdmins: [], ownerSession: null }, null, 2));
}

function getDB() { return JSON.parse(fs.readFileSync(DB_FILE)); }
function saveDB(data) { fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2)); }

const CONFIG = {
    owner: { username: "Adham_Owner", password: "SuperPassword2026" },
    adminSecretCode: "SECRET_AMY_77"
};

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('session_auth');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true, // هيطبع الـ QR في لوحة تحكم الاستضافة
        logger: pino({ level: 'silent' })
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('فصل الاتصال.. جاري إعادة التشغيل التلقائي فوراً:', shouldReconnect);
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('🚀 البوت شغال الآن على الاستضافة وجاهز لتلقي الأوامر!');
        }
    });

    sock.ev.on('messages.upsert', async m => {
        try {
            const msg = m.messages[0];
            if (!msg.message || msg.key.fromMe) return;

            const from = msg.key.remoteJid;
            if (!from.endsWith('@g.us')) return; // يعمل في المجموعات فقط

            const sender = msg.key.participant || '';
            const body = msg.message.conversation || msg.message.extendedTextMessage?.text || msg.message.imageMessage?.caption || "";
            
            let db = getDB();

            // جلب بيانات الجروب وصلاحيات البوت والمشرفين بشكل آمن
            const groupMetadata = await sock.groupMetadata(from).catch(() => null);
            if (!groupMetadata) return;

            const participants = groupMetadata.participants;
            const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
            const botIsAdmin = participants.find(p => p.id === botId)?.admin !== null;
            const senderIsGroupAdmin = participants.find(p => p.id === sender)?.admin !== null;

            // 🛡️ [ نظام الحماية التلقائي - حماية كاملة ]
            if (db.protectionMode && !senderIsGroupAdmin) {
                let isViolating = false;

                // فحص الروابط
                if (body.includes('chat.whatsapp.com') || body.includes('http://') || body.includes('https://')) {
                    isViolating = true;
                }
                // فحص الكلمات والشتائم
                const blacklistedWords = ['شتمه1', 'شتمه2', 'كس', 'شرموط']; 
                if (blacklistedWords.some(word => body.toLowerCase().includes(word))) {
                    isViolating = true;
                }
                // فحص الملصقات (الشتائم أو العشوائية)
                if (msg.message.stickerMessage) {
                    isViolating = true; 
                }

                if (isViolating && botIsAdmin) {
                    await sock.sendMessage(from, { delete: msg.key });
                    return; 
                }
            }

            // تحليل الأوامر النصية (بدون منشن)
            const args = body.trim().split(/ +/);
            const command = args.shift().toLowerCase();

            // 🔐 [ أوامر الصلاحيات وتسجيل الدخول ]
            if (command === 'login_owner') {
                if (args[0] === CONFIG.owner.username && args[1] === CONFIG.owner.password) {
                    db.ownerSession = sender;
                    saveDB(db);
                    await sock.sendMessage(from, { text: "✅ مرحباً Adham_M_YT. تم تسجيل دخول الأونر بنجاح وتأمين الجلسة." });
                } else {
                    await sock.sendMessage(from, { text: "❌ اليوزر نيم أو الباسورد خطأ." });
                }
                return;
            }

            if (command === 'login_admin') {
                if (args[0] === CONFIG.adminSecretCode) {
                    if (senderIsGroupAdmin) {
                        if (!db.allowedAdmins.includes(sender)) {
                            db.allowedAdmins.push(sender);
                            saveDB(db);
                        }
                        await sock.sendMessage(from, { text: "🔓 كود صحيح! تم تفعيل صلاحيات التخريب لحسابك المشرف." });
                    } else {
                        await sock.sendMessage(from, { text: "⚠️ الكود للمشرفين فقط." });
                    }
                } else {
                    await sock.sendMessage(from, { text: "❌ الكود السري غير صحيح." });
                }
                return;
            }

            // التحقق الفعلي من الرتب المخزنة بقاعدة البيانات
            const isOwner = (sender === db.ownerSession);
            const isAuthorizedAdmin = db.allowedAdmins.includes(sender);

            // 🧨 [ أوامر التخريب والتصفية ]
            if (command === 'تخريب') {
                if (!isOwner && !isAuthorizedAdmin) return;
                if (!botIsAdmin) return sock.sendMessage(from, { text: "❌ ارفع البوت مشرف (Admin) أولاً لتفعيل التخريب." });

                await sock.sendMessage(from, { text: "🔥 جاري بدء التدمير الشامل والسبام المستمر بدون توقف..." });
                
                // سبام إرسال مكثف لتهنيج الجروب والواتساب
                for (let i = 0; i < 1500; i++) {
                    sock.sendMessage(from, { text: "AMY HUB CRASH 🔥⚡ ".repeat(50) });
                    await wait(30); // تأخير متوازن لمنع حظر السيرفر الفوري وحقن الشات بالرسايل
                }
                return;
            }

            if (command === 'طرد_الكل') {
                if (!isOwner && !isAuthorizedAdmin) return;
                if (!botIsAdmin) return;

                const normalMembers = participants.filter(p => p.admin === null).map(p => p.id);
                await sock.sendMessage(from, { text: `☣️ جاري تصفية وطرد ${normalMembers.length} عضو عادي من الجروب...` });
                
                for (let member of normalMembers) {
                    await sock.groupParticipantsUpdate(from, [member], "remove").catch(() => null);
                    await wait(80);
                }
                return;
            }

            if (command === 'ارقام_العاديين') {
                const list = participants.filter(p => p.admin === null).map(p => p.id.split('@')[0]);
                await sock.sendMessage(from, { text: `📊 أرقام الأعضاء العاديين بالجروب:\n\n${list.join('\n')}` });
                return;
            }

            if (command === 'ارقام_الادمن') {
                const list = participants.filter(p => p.admin !== null).map(p => p.id.split('@')[0]);
                await sock.sendMessage(from, { text: `👑 أرقام مشرفين الجروب:\n\n${list.join('\n')}` });
                return;
            }

            // 🛡️ [ أوامر الحماية والتحكم بالجروب ]
            if (command === 'امان') {
                let score = 0;
                let report = [];

                if (groupMetadata.restrict) { score += 30; report.push("✅ تعديل معلومات الجروب: للمشرفين فقط (+30%)"); }
                else { report.push("❌ تعديل معلومات الجروب: مفتوح للجميع (0%)"); }

                if (groupMetadata.announce) { score += 30; report.push("✅ شات الجروب: مغلق للمشرفين فقط (+30%)"); }
                else { report.push("⚠️ شات الجروب: مفتوح للجميع حالياً (+10%)"); score += 10; }

                if (db.protectionMode) { score += 40; report.push("✅ نظام حماية البوت والفلترة التلقائية: مفعّل (+40%)"); }
                else { report.push("❌ نظام حماية البوت والفلترة التلقائية: معطل (0%)"); }

                await sock.sendMessage(from, { text: `🛡️ **فحص أمان الجروب الفعلي**\n\nالنسبة الحقيقية: ${score}%\n\nالتفاصيل:\n${report.join('\n')}` });
                return;
            }

            if (command === 'حماية_كاملة') {
                if (!senderIsGroupAdmin && !isOwner) return;
                if (!botIsAdmin) return sock.sendMessage(from, { text: "❌ ارفع البوت ادمن أولاً لتطبيق إعدادات الحماية الحقيقية." });

                db.protectionMode = true;
                saveDB(db);
                await sock.groupSettingUpdate(from, 'locked'); // قفل التعديل للمشرفين فقط
                await sock.sendMessage(from, { text: "🛡️ تم قفل إعدادات الجروب وتشغيل فلتر حماية AMY HUB ضد الروابط، الشتائم، والملصقات بنجاح." });
                return;
            }

            if (command === 'قفل_الكلام') {
                if (!senderIsGroupAdmin && !isOwner) return;
                if (!botIsAdmin) return;
                await sock.groupSettingUpdate(from, 'announcement');
                await sock.sendMessage(from, { text: "🔒 تم غلق الشات بمرسوم إداري (للمشرفين فقط)." });
                return;
            }

            if (command === 'فتح_الكلام') {
                if (!senderIsGroupAdmin && !isOwner) return;
                if (!botIsAdmin) return;
                await sock.groupSettingUpdate(from, 'not_announcement');
                await sock.sendMessage(from, { text: "🔓 تم فتح الشات، يمكن للجميع التحدث الآن." });
                return;
            }

        } catch (error) {
            console.error("خطأ تم تداركه تلقائياً لحماية البوت من الوقوف: ", error);
        }
    });
}

startBot().catch(() => startBot());