import os
import random
from flask import Flask, render_template, request, jsonify

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, "templates"),
    static_folder=os.path.join(BASE_DIR, "static"),
)

# Data Tangga, Ular, dan Petak Spesial Islami
TANGGA = {4: 14, 9: 31, 21: 42, 28: 76, 51: 67, 71: 91, 80: 99}
ULAR = {17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 79}
PETAK_AMAL = [6, 15, 33, 47, 68, 84]
PETAK_HIKMAH = [12, 25, 39, 58, 74, 89]

DAFTAR_HIKMAH = [
    "\"Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lain.\" (HR. Ahmad)",
    "\"Menuntut ilmu itu wajib atas setiap muslim.\" (HR. Ibnu Majah)",
    "\"Senyummu di hadapan saudaramu adalah sedekah.\" (HR. Tirmidzi)",
    "\"Kebersihan adalah sebagian dari iman.\" (HR. Muslim)",
    "\"Barangsiapa bersungguh-sungguh, maka ia akan berhasil.\" (Man Jadda Wajada)",
    "\"Allah mencintai hamba yang tekun dan amanah dalam pekerjaannya.\"",
]

# Bank Soal PAI SMA Kelas XI Semester 1 (Bab 1-3, Bab 4, dan Bab 5)
BANK_SOAL = [
    # ==========================================================================
    # KATEGORI 1: BAB 1-3 (Berpikir Kritis, Syu'abul Iman, & Akhlak)
    # ==========================================================================
    {
        "id": 1,
        "kategori": "bab1_3",
        "pertanyaan": "Kandungan utama Q.S. Ali 'Imran ayat 190–191 adalah tentang...",
        "opsi": [
            "Kewajiban zakat fitrah",
            "Pentingnya berpikir kritis terhadap tanda-tanda kebesaran Allah Swt.",
            "Hukum jual beli dan riba",
            "Pembagian hukum waris",
        ],
        "jawaban": 1,
        "penjelasan": "Q.S. Ali 'Imran 190–191 memerintahkan manusia untuk berpikir kritis mengamati penciptaan langit dan bumi.",
    },
    {
        "id": 2,
        "kategori": "bab1_3",
        "pertanyaan": "Orang yang mampu mengambil pelajaran dari penciptaan langit dan bumi serta senantiasa berzikir dan berpikir disebut...",
        "opsi": ["Ulul Albab", "Muhajirin", "Ansar", "Muttafaqih"],
        "jawaban": 0,
        "penjelasan": "Ulul Albab adalah orang-orang berakal yang senantiasa berzikir dan berpikir atas ciptaan Allah Swt.",
    },
    {
        "id": 3,
        "kategori": "bab1_3",
        "pertanyaan": "Dalam ilmu tajwid, hukum bacaan Mad Lazim harus dibaca panjang sepanjang...",
        "opsi": ["2 harakat", "3 harakat", "4 harakat", "6 harakat"],
        "jawaban": 3,
        "penjelasan": "Mad Lazim wajib dibaca panjang 6 harakat (3 alif).",
    },
    {
        "id": 4,
        "kategori": "bab1_3",
        "pertanyaan": "Memenuhi janji, mensyukuri nikmat, menjaga lisan, dan menutup aib orang lain merupakan bagian dari...",
        "opsi": ["Syu'abul Iman", "Nifak", "Riya", "Bid'ah"],
        "jawaban": 0,
        "penjelasan": "Menepati janji, bersyukur, menjaga lisan, dan menutup aib termasuk cabang-cabang keimanan (Syu'abul Iman).",
    },
    {
        "id": 5,
        "kategori": "bab1_3",
        "pertanyaan": "Membicarakan keburukan atau aib orang lain di belakangnya disebut...",
        "opsi": ["Amanah", "Ghibah", "Tabligh", "Qanaah"],
        "jawaban": 1,
        "penjelasan": "Ghibah adalah membicarakan keburukan orang lain di belakangnya dan termasuk perbuatan tercela.",
    },
    {
        "id": 6,
        "kategori": "bab1_3",
        "pertanyaan": "Perundungan (bullying) yang dilakukan melalui media sosial atau perangkat digital disebut...",
        "opsi": ["Browsing", "Networking", "Cyberbullying", "Uploading"],
        "jawaban": 2,
        "penjelasan": "Cyberbullying adalah bentuk perundungan yang dilakukan lewat media sosial atau platform digital.",
    },
    {
        "id": 7,
        "kategori": "bab1_3",
        "pertanyaan": "Menurut hadis Rasulullah saw., orang yang kuat sebenarnya adalah orang yang...",
        "opsi": [
            "Menang dalam perkelahian",
            "Memiliki tubuh paling besar",
            "Mampu mengendalikan amarahnya",
            "Memiliki banyak harta",
        ],
        "jawaban": 2,
        "penjelasan": "Rasulullah saw. bersabda bahwa orang kuat bukanlah yang menang berkelahi, melainkan yang mampu menahan amarah.",
    },
    {
        "id": 8,
        "kategori": "bab1_3",
        "pertanyaan": "Hukum perjudian (maisir) dalam ajaran Islam adalah...",
        "opsi": ["Mubah", "Makruh", "Sunah", "Haram"],
        "jawaban": 3,
        "penjelasan": "Perjudian (maisir) hukumnya haram karena merusak moral, ekonomi, dan keharmonisan keluarga.",
    },

    # ==========================================================================
    # KATEGORI 2: BAB 4 (Khutbah, Tabligh, & Dakwah)
    # ==========================================================================
    {
        "id": 9,
        "kategori": "bab4",
        "pertanyaan": "Dalil Al-Qur'an yang memerintahkan untuk segera mengingat Allah dan meninggalkan jual beli saat seruan salat Jumat dikumandangkan adalah...",
        "opsi": ["Q.S. Al-Jum'ah: 9", "Q.S. An-Nisa: 115", "Q.S. Al-Ahzab: 39", "Q.S. An-Nahl: 125"],
        "jawaban": 0,
        "penjelasan": "Q.S. Al-Jum'ah/62: 9 memerintahkan orang beriman segera melaksanakan salat Jumat dan meninggalkan jual beli.",
    },
    {
        "id": 10,
        "kategori": "bab4",
        "pertanyaan": "Manakah di bawah ini yang BUKAN termasuk rukun khutbah?",
        "opsi": [
            "Membaca hamdalah dan dua kalimat syahadat",
            "Membaca sholawat kepada Nabi Muhammad Saw.",
            "Menyampaikan pesan takwa dan doa",
            "Membaca Q.S. Al-Ikhlas saat duduk di antara dua khutbah",
        ],
        "jawaban": 3,
        "penjelasan": "Membaca Q.S. Al-Ikhlas saat duduk di antara dua khutbah termasuk sunnah khutbah, bukan rukun khutbah.",
    },
    {
        "id": 11,
        "kategori": "bab4",
        "pertanyaan": "Secara bahasa, kata 'Tabligh' berasal dari bahasa Arab (بَلَّغَ - يُبَلِّغُ - تَبْلِيْغًا) yang artinya...",
        "opsi": ["Memanggil", "Menyampaikan", "Berpidato", "Berdiskusi"],
        "jawaban": 1,
        "penjelasan": "Tabligh secara bahasa berarti menyampaikan pesan ajaran Islam kepada umat.",
    },
    {
        "id": 12,
        "kategori": "bab4",
        "pertanyaan": "Salah satu perbedaan mendasar antara khutbah dengan tabligh/dakwah adalah...",
        "opsi": [
            "Khutbah boleh dilakukan perempuan, tabligh hanya laki-laki",
            "Khutbah terikat oleh rukun, sedangkan tabligh dan dakwah tidak ada rukun",
            "Tabligh wajib dilakukan di atas mimbar, khutbah tidak",
            "Khutbah tidak bersumber dari Al-Qur'an dan hadis",
        ],
        "jawaban": 1,
        "penjelasan": "Khutbah terikat syarat & rukun tertentu serta dilakukan laki-laki di atas mimbar, sedangkan tabligh/dakwah tidak terikat rukun.",
    },
    {
        "id": 13,
        "kategori": "bab4",
        "pertanyaan": "Berdakwah dengan menggunakan media tulisan seperti buku, artikel, karya tulis, dan konten media sosial disebut...",
        "opsi": ["Dakwah bil lisan", "Dakwah bil kitabah", "Dakwah bil hal", "Dakwah bil qalbi"],
        "jawaban": 1,
        "penjelasan": "Dakwah bil kitabah adalah dakwah melalui tulisan, sedangkan bil lisan dengan ceramah dan bil hal dengan perbuatan.",
    },
    {
        "id": 14,
        "kategori": "bab4",
        "pertanyaan": "Dalam Q.S. An-Nahl ayat 125, metode dakwah dengan pengajaran yang baik, damai, santun, dan menyenangkan disebut...",
        "opsi": ["Al-Hikmah", "Mau'idhah Hasanah", "Al-Mujadalah", "Uswatun Hasanah"],
        "jawaban": 1,
        "penjelasan": "Mau'idhah hasanah berarti pengajaran yang baik, damai, santun, dan menenteramkan hati.",
    },
    {
        "id": 15,
        "kategori": "bab4",
        "pertanyaan": "Metode dakwah dengan cara dialog, diskusi, atau debat yang beradab dan menghargai pendapat orang lain disebut...",
        "opsi": ["Al-Mujadalah", "Al-Hikmah", "Tawasuth", "Khutbah 'Idain"],
        "jawaban": 0,
        "penjelasan": "Al-Mujadalah adalah dakwah melalui dialog atau diskusi dengan cara yang baik dan beradab.",
    },
    {
        "id": 16,
        "kategori": "bab4",
        "pertanyaan": "Khutbah yang dilakukan karena adanya fenomena alam berupa gerhana matahari disebut khutbah salat...",
        "opsi": ["Khusuf", "Kusuf", "Istisqa'", "'Idain"],
        "jawaban": 1,
        "penjelasan": "Salat Kusuf adalah salat gerhana matahari, sedangkan Khusuf gerhana bulan dan Istisqa' minta hujan.",
    },

    # ==========================================================================
    # KATEGORI 3: BAB 5 (Peran Tokoh Ulama Nusantara Sebelum Abad ke-19)
    # ==========================================================================
    {
        "id": 17,
        "kategori": "bab5",
        "pertanyaan": "Teori yang menyatakan bahwa Islam masuk ke Nusantara melalui para pedagang dari India sekitar abad ke-13 M adalah...",
        "opsi": ["Teori Arab (Makkah)", "Teori Persia", "Teori Gujarat", "Teori Tiongkok"],
        "jawaban": 2,
        "penjelasan": "Teori Gujarat berpendapat bahwa Islam masuk ke Nusantara lewat pedagang Gujarat (India) sekitar abad ke-13 M.",
    },
    {
        "id": 18,
        "kategori": "bab5",
        "pertanyaan": "Menurut Teori Arab (Makkah), Islam dibawa langsung oleh para pedagang Arab ke Nusantara sejak abad ke-...",
        "opsi": ["Abad ke-7 M", "Abad ke-11 M", "Abad ke-13 M", "Abad ke-15 M"],
        "jawaban": 0,
        "penjelasan": "Teori Arab menyatakan Islam sudah masuk sejak abad ke-7 M melalui jalur perdagangan internasional.",
    },
    {
        "id": 19,
        "kategori": "bab5",
        "pertanyaan": "Tokoh Wali Songo yang dikenal sebagai pelopor dakwah Islam di Jawa melalui pendidikan, pelayanan sosial, dan perdagangan adalah...",
        "opsi": ["Sunan Bonang", "Sunan Gresik (Maulana Malik Ibrahim)", "Sunan Gunung Jati", "Sunan Kudus"],
        "jawaban": 1,
        "penjelasan": "Sunan Gresik (Maulana Malik Ibrahim) adalah pelopor dakwah Islam di Pulau Jawa.",
    },
    {
        "id": 20,
        "kategori": "bab5",
        "pertanyaan": "Ulama Nusantara yang mendirikan Pesantren Ampel Denta sebagai pusat pendidikan Islam dan melahirkan banyak ulama besar adalah...",
        "opsi": ["Sunan Ampel", "Sunan Kalijaga", "Sunan Muria", "Sunan Drajat"],
        "jawaban": 0,
        "penjelasan": "Sunan Ampel mendirikan Pesantren Ampel Denta yang menjadi pusat kaderisasi ulama di Jawa.",
    },
    {
        "id": 21,
        "kategori": "bab5",
        "pertanyaan": "Sunan Bonang terkenal mengembangkan strategi dakwah Islam melalui media seni berupa...",
        "opsi": ["Wayang kulit dan seni ukir", "Gamelan dan tembang Islami", "Pencak silat", "Kaligrafi masjid"],
        "jawaban": 1,
        "penjelasan": "Sunan Bonang berdakwah menggunakan seni gamelan dan tembang yang sarat nilai-nilai Islam.",
    },
    {
        "id": 22,
        "kategori": "bab5",
        "pertanyaan": "Tokoh Wali Songo yang menggunakan pendekatan budaya seperti wayang, seni ukir, dan tradisi masyarakat agar Islam mudah diterima adalah...",
        "opsi": ["Sunan Ampel", "Sunan Gresik", "Sunan Kalijaga", "Sunan Gunung Jati"],
        "jawaban": 2,
        "penjelasan": "Sunan Kalijaga menggunakan wayang, seni ukir, dan budaya lokal sebagai media dakwah yang damai.",
    },
    {
        "id": 23,
        "kategori": "bab5",
        "pertanyaan": "Tokoh ulama yang berperan besar dalam penyebaran Islam di wilayah Cirebon dan Banten adalah...",
        "opsi": ["Sunan Kudus", "Sunan Gunung Jati", "Sunan Bonang", "Sunan Gresik"],
        "jawaban": 1,
        "penjelasan": "Sunan Gunung Jati menyebarkan Islam secara luas di wilayah Cirebon dan Banten.",
    },
    {
        "id": 24,
        "kategori": "bab5",
        "pertanyaan": "Mengapa penyebaran Islam oleh para ulama di Nusantara dapat diterima dengan baik oleh masyarakat?",
        "opsi": [
            "Dilakukan dengan cara memaksa dan kekerasan",
            "Menghapus seluruh budaya lokal secara sepihak",
            "Disampaikan secara damai, santun, bijaksana, dan menghargai budaya lokal",
            "Hanya diajarkan kepada kalangan bangsawan saja",
        ],
        "jawaban": 2,
        "penjelasan": "Para ulama Nusantara berdakwah dengan damai, hikmah, keteladanan, dan menghargai budaya setempat.",
    },
]


# ==============================================================================
# 1. FUNGSI (def) & REKURSIF
# ==============================================================================
def simulasi_langkah_rekursif(posisi_sekarang, sisa_langkah, arah=1):
    if sisa_langkah == 0:
        return [posisi_sekarang]

    posisi_berikutnya = posisi_sekarang + arah
    if posisi_berikutnya > 100:
        posisi_berikutnya = 99
        arah = -1

    return [posisi_sekarang] + simulasi_langkah_rekursif(
        posisi_berikutnya, sisa_langkah - 1, arah
    )


def hitung_bonus_streak_rekursif(streak):
    if streak <= 0:
        return 0
    return (streak * 15) + hitung_bonus_streak_rekursif(streak - 1)


# ==============================================================================
# 2. ALGORITMA GREEDY
# ==============================================================================
def greedy_rekomendasi_dadu(posisi_awal):
    dadu_terbaik = 1
    posisi_terbaik = posisi_awal

    for dadu in range(1, 7):
        target = posisi_awal + dadu
        if target > 100:
            target = 100 - (target - 100)

        if target in TANGGA:
            hasil = TANGGA[target]
        elif target in ULAR:
            hasil = ULAR[target]
        else:
            hasil = target

        if hasil > posisi_terbaik:
            posisi_terbaik = hasil
            dadu_terbaik = dadu

    return {"dadu_terbaik": dadu_terbaik, "target_maksimal": posisi_terbaik}


# ==============================================================================
# 3. DYNAMIC PROGRAMMING (PEMROGRAMAN DINAMIS)
# ==============================================================================
def dp_langkah_minimum_ke_finish():
    INF = 999
    dp = [INF] * 101
    dp[100] = 0

    for _ in range(100):
        berubah = False
        for pos in range(99, -1, -1):
            terbaik = dp[pos]
            for dadu in range(1, 7):
                tujuan = pos + dadu
                if tujuan > 100:
                    tujuan = 100 - (tujuan - 100)

                if tujuan in TANGGA:
                    tujuan = TANGGA[tujuan]
                elif tujuan in ULAR:
                    tujuan = ULAR[tujuan]

                if dp[tujuan] + 1 < terbaik:
                    terbaik = dp[tujuan] + 1

            if terbaik < dp[pos]:
                dp[pos] = terbaik
                berubah = True
        if not berubah:
            break

    return dp


TABEL_DP = dp_langkah_minimum_ke_finish()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/board-data", methods=["GET"])
def get_board_data():
    return jsonify(
        {
            "tangga": TANGGA,
            "ular": ULAR,
            "petak_amal": PETAK_AMAL,
            "petak_hikmah": PETAK_HIKMAH,
        }
    )


@app.route("/api/roll-dice", methods=["POST"])
def roll_dice():
    data = request.get_json(silent=True) or {}
    kategori = data.get("kategori", "semua")

    if kategori == "semua":
        kandidat = BANK_SOAL
    else:
        kandidat = [s for s in BANK_SOAL if s["kategori"] == kategori]
        if not kandidat:
            kandidat = BANK_SOAL

    nama_kategori = {
        "bab1_3": "Berpikir Kritis & Akhlak",
        "bab4": "Khutbah, Tabligh & Dakwah",
        "bab5": "Ulama Nusantara",
    }

    dadu = random.randint(1, 6)
    soal = random.choice(kandidat)
    return jsonify(
        {
            "dadu": dadu,
            "soal": {
                "id": soal["id"],
                "kategori": nama_kategori.get(soal["kategori"], "PAI"),
                "pertanyaan": soal["pertanyaan"],
                "opsi": soal["opsi"],
            },
        }
    )


@app.route("/api/hint-5050", methods=["POST"])
def hint_5050():
    data = request.get_json()
    soal_id = data.get("soal_id")

    soal_ditemukan = None
    for s in BANK_SOAL:
        if s["id"] == soal_id:
            soal_ditemukan = s
            break

    if not soal_ditemukan:
        return jsonify({"error": "Soal tidak ditemukan"}), 400

    opsi_salah = [i for i in range(4) if i != soal_ditemukan["jawaban"]]
    dihapus = random.sample(opsi_salah, 2)
    return jsonify({"dihapus": dihapus})


@app.route("/api/submit-answer", methods=["POST"])
def submit_answer():
    data = request.get_json()
    soal_id = data.get("soal_id")
    jawaban_user = data.get("jawaban")
    posisi_awal = int(data.get("posisi", 0))
    dadu = int(data.get("dadu", 1))
    sisa_waktu = int(data.get("sisa_waktu", 0))
    streak = int(data.get("streak", 0))
    punya_perisai = bool(data.get("perisai", False))

    soal_ditemukan = None
    for s in BANK_SOAL:
        if s["id"] == soal_id:
            soal_ditemukan = s
            break

    if not soal_ditemukan:
        return jsonify({"error": "Soal tidak ditemukan"}), 400

    benar = jawaban_user == soal_ditemukan["jawaban"]
    jalur = [posisi_awal]
    posisi_akhir = posisi_awal
    peristiwa = "tetap"
    pesan_spesial = ""
    poin_didapat = 0
    streak_baru = 0
    perisai_baru = punya_perisai
    extra_turn = False

    if benar:
        streak_baru = streak + 1
        jalur = simulasi_langkah_rekursif(posisi_awal, dadu)
        posisi_setelah_jalan = jalur[-1]
        bonus_streak = hitung_bonus_streak_rekursif(streak_baru)
        poin_didapat = 100 + (sisa_waktu * 5) + bonus_streak

        if dadu == 6 and posisi_setelah_jalan < 100:
            extra_turn = True
            pesan_spesial = "⚡ Dadu 6 & Benar! Kamu dapat 1x Giliran Tambahan!"

        if streak_baru >= 2 and not perisai_baru:
            perisai_baru = True
            pesan_spesial = "🛡️ Streak 2x! Kamu mendapat Perisai Istighfar (Anti-Ular)!"

        if posisi_setelah_jalan in TANGGA:
            posisi_akhir = TANGGA[posisi_setelah_jalan]
            peristiwa = "tangga"
            poin_didapat += 50
        elif posisi_setelah_jalan in ULAR:
            if perisai_baru:
                posisi_akhir = posisi_setelah_jalan
                peristiwa = "terlindungi"
                perisai_baru = False
                pesan_spesial = "🛡️ Alhamdulillah! Perisai Istighfar melindungimu dari ular!"
            else:
                posisi_akhir = ULAR[posisi_setelah_jalan]
                peristiwa = "ular"
        elif posisi_setelah_jalan in PETAK_AMAL:
            peristiwa = "amal"
            hadiah = random.choice(["poin", "perisai", "lompat"])
            if hadiah == "poin":
                posisi_akhir = posisi_setelah_jalan
                poin_didapat += 80
                pesan_spesial = "🤲 Petak Berkah! Kamu mendapat bonus +80 poin amal!"
            elif hadiah == "perisai":
                posisi_akhir = posisi_setelah_jalan
                perisai_baru = True
                pesan_spesial = "🤲 Petak Berkah! Kamu mendapat 🛡️ Perisai Istighfar!"
            else:
                posisi_akhir = min(100, posisi_setelah_jalan + 2)
                jalur.append(posisi_akhir)
                pesan_spesial = "🤲 Petak Berkah! Langkah Berkah, maju +2 petak ekstra!"
        elif posisi_setelah_jalan in PETAK_HIKMAH:
            posisi_akhir = posisi_setelah_jalan
            peristiwa = "hikmah"
            poin_didapat += 50
            pesan_spesial = f"📖 Hikmah (+50p): {random.choice(DAFTAR_HIKMAH)}"
        else:
            posisi_akhir = posisi_setelah_jalan
            peristiwa = "maju"
    else:
        streak_baru = 0
        posisi_akhir = posisi_awal
        peristiwa = "salah"

    menang = posisi_akhir == 100
    rekomendasi_greedy = greedy_rekomendasi_dadu(posisi_akhir)
    min_lemparan_dp = TABEL_DP[posisi_akhir]

    return jsonify(
        {
            "benar": benar,
            "jawaban_benar": soal_ditemukan["jawaban"],
            "penjelasan": soal_ditemukan["penjelasan"],
            "jalur": jalur,
            "posisi_akhir": posisi_akhir,
            "peristiwa": peristiwa,
            "pesan_spesial": pesan_spesial,
            "poin_didapat": poin_didapat,
            "streak_baru": streak_baru,
            "perisai_baru": perisai_baru,
            "extra_turn": extra_turn,
            "menang": menang,
            "analisis": {
                "greedy": rekomendasi_greedy,
                "dp_min_lemparan": min_lemparan_dp,
            },
        }
    )


@app.route("/api/leaderboard", methods=["POST"])
def leaderboard():
    data = request.get_json()
    pemain_list = data.get("pemain", [])

    hasil = []
    for p in pemain_list:
        pos = int(p.get("posisi", 0))
        hasil.append(
            {
                "nama": p["nama"],
                "warna": p["warna"],
                "icon": p["icon"],
                "posisi": pos,
                "poin": int(p.get("poin", 0)),
                "dp_min_lemparan": TABEL_DP[pos],
                "greedy_dadu": greedy_rekomendasi_dadu(pos)["dadu_terbaik"],
            }
        )

    hasil.sort(key=lambda x: (x["posisi"], x["poin"]), reverse=True)
    return jsonify({"peringkat": hasil})


if __name__ == "__main__":
    app.run(debug=True, port=5000)