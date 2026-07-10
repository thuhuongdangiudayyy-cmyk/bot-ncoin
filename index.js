const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Giả lập cơ sở dữ liệu lưu trữ
let db = {
    coins: {},      // Tiền .ncoin tài khoản chính
    bank: {},       // Tiền gửi ngân hàng
    bankTime: {},   // Thời gian gửi tiền gần nhất
    pets: {}        // Danh sách thú cưng sở hữu
};

// Cấu hình trứng và pet xịn
const PET_SHOP = {
    'Trứng Thường': { price: 500, rates: { '🐶 Chó Cỏ': 0.70, '🐱 Mèo Mướp': 0.25, '🦊 Cáo Nhỏ': 0.05 } },
    'Trứng Thần Thoại': { price: 5000, rates: { '🦁 Sư Tử Vàng': 0.60, '🐉 Long Thần': 0.35, '✨ Phượng Hoàng Lửa': 0.05 } }
};

// Bộ xử lý lỗi toàn cục giúp bot không bị sập
process.on('unhandledRejection', error => console.error('Lỗi chưa xử lý:', error));
process.on('uncaughtException', error => console.error('Lỗi hệ thống:', error));

client.once('ready', () => console.log(`Bot online: ${client.user.tag}`));

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    const userId = message.author.id;
    const args = message.content.trim().split(/ +/);
    const command = args[0].toLowerCase();

    // Khởi tạo tài khoản mới nếu chưa có trong DB
    if (db.coins[userId] === undefined) db.coins[userId] = 1000; // Tặng sẵn 1000 ncoin trải nghiệm
    if (db.bank[userId] === undefined) db.bank[userId] = 0;
    if (db.pets[userId] === undefined) db.pets[userId] = [];

    try {
        // --- 1. HỆ THỐNG TIỀN TỆ & ADMIN ---
        if (command === '.ncoin') {
            return message.reply(`🪙 Số dư: **${db.coins[userId]} .ncoin** | Ngân hàng: **${db.bank[userId]} .ncoin**`);
        }

        // Lệnh Admin: Thêm tiền (Ví dụ: !addmoney @user 5000)
        if (command === '!addmoney') {
            if (!message.member.permissions.has('Administrator')) return message.reply('❌ Bạn không có quyền Admin!');
            const target = message.mentions.users.first();
            const amount = parseInt(args[2]);
            if (!target || isNaN(amount)) return message.reply('❌ Cú pháp: `!addmoney @user [số tiền]`');
            db.coins[target.id] = (db.coins[target.id] || 0) + amount;
            return message.reply(`✅ Đã thêm **${amount} .ncoin** cho **${target.username}**.`);
        }

        // Lệnh Admin: Xóa tiền (Ví dụ: !delmoney @user 2000)
        if (command === '!delmoney') {
            if (!message.member.permissions.has('Administrator')) return message.reply('❌ Bạn không có quyền Admin!');
            const target = message.mentions.users.first();
            const amount = parseInt(args[2]);
            if (!target || isNaN(amount)) return message.reply('❌ Cú pháp: `!delmoney @user [số tiền]`');
            db.coins[target.id] = Math.max(0, (db.coins[target.id] || 0) - amount);
            return message.reply(`💸 Đã thu hồi **${amount} .ncoin** từ **${target.username}**.`);
        }

        // --- 2. GAME CÁ CƯỢC (TAI XIU, ROULETTE, BAU CUA) ---
        // Lệnh Tài Xỉu: !taixiu [tai/xiu] [tiền]
        if (command === '!taixiu') {
            const betOn = args[1]?.toLowerCase();
            const betAmount = parseInt(args[2]);
            if (!['tai', 'xiu'].includes(betOn) || isNaN(betAmount) || betAmount <= 0) {
                return message.reply('❌ Cú pháp: `!taixiu [tai/xiu] [số tiền]`');
            }
            if (db.coins[userId] < betAmount) return message.reply('❌ Bạn không đủ tiền!');

            const d1 = Math.floor(Math.random() * 6) + 1;
            const d2 = Math.floor(Math.random() * 6) + 1;
            const d3 = Math.floor(Math.random() * 6) + 1;
            const total = d1 + d2 + d3;
            const result = total >= 11 ? 'tai' : 'xiu';

            db.coins[userId] -= betAmount;
            if (betOn === result) {
                db.coins[userId] += betAmount * 2;
                return message.reply(`🎲 Kết quả: **${d1} + ${d2} + ${d3} = ${total} (${result.toUpperCase()})**. Bạn thắng! 🎉 +${betAmount} .ncoin`);
            } else {
                return message.reply(`🎲 Kết quả: **${d1} + ${d2} + ${d3} = ${total} (${result.toUpperCase()})**. Bạn thua sạch rồi! 😭`);
            }
        }

        // Lệnh Roulette: !roulette [red/black/so] [tiền] (Ví dụ: !roulette red 100 hoặc !roulette 17 500)
        if (command === '!roulette') {
            const betOn = args[1]?.toLowerCase();
            const betAmount = parseInt(args[2]);
            if (!betOn || isNaN(betAmount) || betAmount <= 0) return message.reply('❌ Cú pháp: `!roulette [red/black/0-36] [số tiền]`');
            if (db.coins[userId] < betAmount) return message.reply('❌ Bạn không đủ tiền!');

            const spinResult = Math.floor(Math.random() * 37);
            let color = spinResult === 0 ? 'green' : (spinResult % 2 === 0 ? 'black' : 'red');
            db.coins[userId] -= betAmount;

            let isWin = false;
            let multiplier = 2;

            if (betOn === color) {
                isWin = true;
            } else if (!isNaN(parseInt(betOn)) && parseInt(betOn) === spinResult) {
                isWin = true;
                multiplier = 35; // Trúng chính xác số ăn gấp 35 lần
            }

            if (isWin) {
                const prize = betAmount * multiplier;
                db.coins[userId] += prize;
                return message.reply(`🎡 Vòng quay dừng ở ô số **${spinResult} (${color.toUpperCase()})**. Bạn đã thắng lớn! 🌟 +${prize} .ncoin`);
            } else {
                return message.reply(`🎡 Vòng quay dừng ở ô số **${spinResult} (${color.toUpperCase()})**. Chúc bạn may mắn lần sau!`);
            }
        }

        // Lệnh Bầu Cua: !baucua [bau/cua/tom/ca/ga/nai] [tiền]
        if (command === '!baucua') {
            const mascots = ['bau', 'cua', 'tom', 'ca', 'ga', 'nai'];
            const betOn = args[1]?.toLowerCase();
            const betAmount = parseInt(args[2]);
            if (!mascots.includes(betOn) || isNaN(betAmount) || betAmount <= 0) {
                return message.reply('❌ Cú pháp: `!baucua [bau/cua/tom/ca/ga/nai] [số tiền]`');
            }
            if (db.coins[userId] < betAmount) return message.reply('❌ Bạn không đủ tiền!');

            const r1 = mascots[Math.floor(Math.random() * 6)];
            const r2 = mascots[Math.floor(Math.random() * 6)];
            const r3 = mascots[Math.floor(Math.random() * 6)];
            const matches = [r1, r2, r3].filter(m => m === betOn).length;

            db.coins[userId] -= betAmount;
            if (matches > 0) {
                const winAmount = betAmount * (matches + 1);
                db.coins[userId] += winAmount;
                return message.reply(`🎲 Bầu Cua ra: **${r1.toUpperCase()} | ${r2.toUpperCase()} | ${r3.toUpperCase()}**. Bạn trúng ${matches} con! 🦊 +${winAmount} .ncoin`);
            } else {
                return message.reply(`🎲 Bầu Cua ra: **${r1.toUpperCase()} | ${r2.toUpperCase()} | ${r3.toUpperCase()}**. Không có con nào của bạn cả.`);
            }
        }

        // --- 3. HỆ THỐNG NGÂN HÀNG LÃI SUẤT 1H x 4.5 ---
        // Gửi tiền: !bank deposit [tiền] | Rút tiền: !bank withdraw | Thu lãi: !bank claim
        if (command === '!bank') {
            const subCommand = args[1]?.toLowerCase();
            if (subCommand === 'deposit') {
                const amount = parseInt(args[2]);
                if (isNaN(amount) || amount <= 0 || db.coins[userId] < amount) return message.reply('❌ Số tiền gửi không hợp lệ hoặc bạn không đủ số dư!');
                db.coins[userId] -= amount;
                db.bank[userId] += amount;
                db.bankTime[userId] = Date.now(); // Lưu mốc thời gian gửi tiền
                return message.reply(`🏦 Đã gửi **${amount} .ncoin** vào ngân hàng thành công! Đang tích lũy lãi.`);
            }

            if (subCommand === 'withdraw') {
                if (db.bank[userId] <= 0) return message.reply('❌ Tài khoản ngân hàng của bạn không có tiền!');
                db.coins[userId] += db.bank[userId];
                message.reply(`🏦 Bạn đã rút toàn bộ **${db.bank[userId]} .ncoin** về ví chính.`);
                db.bank[userId] = 0;
                return;
            }

            if (subCommand === 'claim') {
                const startTime = db.bankTime[userId];
                if (!startTime || db.bank[userId] <= 0) return message.reply('❌ Bạn không có khoản tiền gửi tích lũy lãi nào!');
                
                const hours = (Date.now() - startTime) / (1000 * 60 * 60); // Tính thời gian trôi qua theo giờ
                if (hours < 1) return message.reply(`⏳ Tiền của bạn chưa gửi đủ 1 tiếng để nhận lãi (Hiện tại: ${(hours * 60).toFixed(0)} phút).`);

                // Tính lãi suất x4.5 mỗi giờ
                const interest = Math.floor(db.bank[userId] * 4.5 * Math.floor(hours));
                db.coins[userId] += interest;
                db.bankTime[userId] = Date.now(); // Reset thời gian nhận lãi tiếp theo
                return message.reply(`💰 Chúc mừng! Bạn nhận được khoản lãi suất khổng lồ x4.5 sau thời gian tích lũy: **+${interest} .ncoin**`);
            }
            return message.reply('❌ Cú pháp ngân hàng: `!bank deposit [tiền]`, `!bank claim` (Nhận lãi sau mỗi 1 giờ), hoặc `!bank withdraw` (Rút hết).');
        }

        // --- 4. HỆ THỐNG NUÔI PET & MỞ TRỨNG ---
        if (command === '!pet') {
            const subCommand = args[1]?.toLowerCase();
            
            // !pet shop: Xem danh sách trứng giá tiền
            if (subCommand === 'shop') {
                return message.reply('🥚 **DANH SÁCH TIỆM TRỨNG THÚ CƯNG** 🥚\n1. `Trứng Thường` - Giá: **500 .ncoin** (Thú cưng cơ bản)\n2. `Trứng Thần Thoại` - Giá: **5000 .ncoin** (Cơ hội mở ra Thượng cổ Thần Thú xịn)');
            }

            // !pet buy [Thường/Thần Thoại]: Mua trứng ngẫu nhiên tỉ lệ mở
            if (subCommand === 'buy') {
