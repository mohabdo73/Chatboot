// تحميل متغيرات البيئة من ملف .env
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// التحقق من وجود مفتاح API
if (!OPENAI_API_KEY || OPENAI_API_KEY === 'your_new_openai_api_key_here') {
    console.error('⚠️  خطأ: مفتاح OpenAI API غير موجود!');
    console.error('يرجى إضافة مفتاح API في ملف .env');
    process.exit(1);
}

// إعداد rate limiting لحماية API
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 دقيقة
    max: 50, // حد أقصى 50 طلب لكل 15 دقيقة
    message: { error: 'تم تجاوز الحد الأقصى للطلبات. يرجى المحاولة لاحقاً.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Middleware
app.use(cors());
app.use(express.json());
app.use('/chat', limiter); // تطبيق rate limiting على endpoint الدردشة

// نقطة نهاية الدردشة
app.post('/chat', async (req, res) => {
    try {
        const { messages } = req.body; // استقبال مصفوفة الرسائل بدلاً من رسالة واحدة

        // التحقق من صحة البيانات
        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({
                error: 'يجب إرسال مصفوفة رسائل صالحة'
            });
        }

        // إرسال الطلب إلى OpenAI
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${OPENAI_API_KEY}`
            },
            body: JSON.stringify({
                model: 'gpt-3.5-turbo',
                messages: messages,
                temperature: 0.7,
                max_tokens: 1000
            })
        });

        // التحقق من نجاح الطلب
        if (!response.ok) {
            const errorData = await response.json();
            console.error('OpenAI API Error:', errorData);

            // معالجة أخطاء محددة
            if (response.status === 401) {
                return res.status(401).json({
                    error: 'مفتاح API غير صالح'
                });
            } else if (response.status === 429) {
                return res.status(429).json({
                    error: 'تم تجاوز حد الاستخدام. يرجى المحاولة لاحقاً.'
                });
            } else {
                return res.status(response.status).json({
                    error: 'حدث خطأ في الاتصال بـ OpenAI'
                });
            }
        }

        const data = await response.json();
        res.json(data);

    } catch (err) {
        console.error('Server Error:', err);
        res.status(500).json({
            error: 'حدث خطأ في الخادم',
            details: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }
});

// نقطة نهاية للتحقق من حالة الخادم
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        message: 'الخادم يعمل بشكل صحيح',
        timestamp: new Date().toISOString()
    });
});

// بدء الخادم
app.listen(PORT, () => {
    console.log('✅ الخادم يعمل على http://localhost:' + PORT);
    console.log('📡 نقطة نهاية الدردشة: POST /chat');
    console.log('🏥 نقطة نهاية الحالة: GET /health');
});