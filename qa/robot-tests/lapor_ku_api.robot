*** Settings ***
Library           RequestsLibrary
Library           Collections
Library           OperatingSystem

Suite Setup       Create Session    lapor_ku    http://localhost:3000    verify=False
Suite Teardown    Delete All Sessions

*** Variables ***
${BASE_URL}         http://localhost:3000
${EMAIL}            robot_test@umuka.ac.id
${PASSWORD}         RobotTest123
${NAME}             Robot Tester
${TOKEN}            ${EMPTY}
${ADMIN_EMAIL}      admin@lapor-ku.com
${ADMIN_PASSWORD}   AdminLapor123
${ADMIN_TOKEN}      ${EMPTY}
${REPORT_ID}        ${EMPTY}
${REPORT_ID2}       ${EMPTY}
${REPORT_ID3}       ${EMPTY}

*** Test Cases ***

# ════════════════════════════════════════════
# GRUP 1: AUTH & HEALTH
# ════════════════════════════════════════════
TC-INT-001 API Gateway Harus Merespon Health Check
    [Documentation]    Verifikasi API Gateway aktif dan merespon
    [Tags]    smoke    health
    ${response}=    GET On Session    lapor_ku    /health
    Should Be Equal As Integers    ${response.status_code}    200
    ${body}=    Set Variable    ${response.json()}
    Should Contain    ${body}[status]    berjalan

TC-INT-002 Register User Baru Harus Berhasil
    [Documentation]    Verifikasi alur registrasi user baru
    [Tags]    auth    register
    ${body}=    Create Dictionary
    ...    name=${NAME}
    ...    email=${EMAIL}
    ...    password=${PASSWORD}
    ${response}=    POST On Session    lapor_ku    /api/auth/register    json=${body}
    ...    expected_status=any
    Run Keyword If    ${response.status_code} == 409
    ...    Log    User sudah terdaftar dari test sebelumnya, lanjut
    Run Keyword If    ${response.status_code} == 201
    ...    Should Contain    ${response.json()}[message]    berhasil

TC-INT-003 Register Tanpa Email Harus Ditolak
    [Documentation]    Verifikasi validasi input register
    [Tags]    auth    register    negative
    ${body}=    Create Dictionary
    ...    name=Test User
    ...    password=Test1234
    ${response}=    POST On Session    lapor_ku    /api/auth/register
    ...    json=${body}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    400

TC-INT-004 Login Dengan Kredensial Valid Harus Kembalikan Token
    [Documentation]    Verifikasi login dan mendapat JWT token
    [Tags]    auth    login
    ${body}=    Create Dictionary
    ...    email=${EMAIL}
    ...    password=${PASSWORD}
    ${response}=    POST On Session    lapor_ku    /api/auth/login    json=${body}
    Should Be Equal As Integers    ${response.status_code}    200
    ${json}=    Set Variable    ${response.json()}
    Should Contain    ${json}    token
    Set Suite Variable    ${TOKEN}    ${json}[token]
    Log    Token mahasiswa berhasil didapat

TC-INT-005 Login Dengan Password Salah Harus Ditolak
    [Documentation]    Verifikasi penolakan login dengan password salah
    [Tags]    auth    login    negative
    ${body}=    Create Dictionary
    ...    email=${EMAIL}
    ...    password=passwordSalahBanget999
    ${response}=    POST On Session    lapor_ku    /api/auth/login
    ...    json=${body}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    401

TC-INT-006 Akses Laporan Tanpa Token Harus Ditolak
    [Documentation]    Verifikasi proteksi JWT pada route laporan
    [Tags]    auth    security
    ${response}=    GET On Session    lapor_ku    /api/reports
    ...    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    401

# ════════════════════════════════════════════
# GRUP 2: CRUD LAPORAN (MAHASISWA)
# ════════════════════════════════════════════
TC-INT-007 Get Semua Laporan Dengan Token Valid
    [Documentation]    Verifikasi pengambilan daftar laporan milik sendiri
    [Tags]    reports    get
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${response}=    GET On Session    lapor_ku    /api/reports    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200
    ${json}=    Set Variable    ${response.json()}
    Should Contain    ${json}    data

TC-INT-008 Buat Laporan Baru Dengan Kategori Harus Berhasil
    [Documentation]    Verifikasi pembuatan laporan baru lengkap dengan kategori
    [Tags]    reports    create
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary
    ...    title=Laporan Robot Framework Test
    ...    description=Laporan ini dibuat otomatis oleh Robot Framework
    ...    category=Infrastruktur
    ...    latitude=${-7.5566}
    ...    longitude=${110.7797}
    ${response}=    POST On Session    lapor_ku    /api/reports
    ...    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    201
    ${json}=    Set Variable    ${response.json()}
    Should Contain    ${json}[message]    berhasil
    Should Be Equal As Strings    ${json}[data][category]    Infrastruktur
    Set Suite Variable    ${REPORT_ID}    ${json}[data][id]
    Log    Laporan dibuat dengan ID: ${REPORT_ID}

TC-INT-009 Buat Laporan Tanpa Judul Harus Ditolak
    [Documentation]    Verifikasi validasi input laporan
    [Tags]    reports    create    negative
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary
    ...    description=Laporan tanpa judul
    ...    latitude=${-7.5566}
    ...    longitude=${110.7797}
    ${response}=    POST On Session    lapor_ku    /api/reports
    ...    json=${body}    headers=${headers}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    400

TC-INT-010 Update Laporan Yang Masih Pending Harus Berhasil
    [Documentation]    Verifikasi edit laporan (PATCH) saat status masih pending
    [Tags]    reports    update
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary
    ...    title=Laporan Robot Framework Test (Direvisi)
    ...    description=Deskripsi sudah diperbarui oleh Robot Framework
    ...    category=Kebersihan
    ${response}=    PATCH On Session    lapor_ku    /api/reports/${REPORT_ID}
    ...    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200
    ${json}=    Set Variable    ${response.json()}
    Should Be Equal As Strings    ${json}[data][category]    Kebersihan

# ════════════════════════════════════════════
# GRUP 3: ADMIN — AKSES & OTORISASI
# ════════════════════════════════════════════
TC-INT-011 Mahasiswa Tidak Boleh Akses Endpoint Admin
    [Documentation]    Verifikasi role-based access control: mahasiswa ditolak dari route admin
    [Tags]    admin    security
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${response}=    GET On Session    lapor_ku    /api/reports/admin/all
    ...    headers=${headers}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    403

TC-INT-012 Login Admin Harus Berhasil
    [Documentation]    Precondition: akun admin harus sudah di-seed di database.
    ...                Verifikasi login admin dan role dalam token benar.
    [Tags]    admin    login
    ${body}=    Create Dictionary
    ...    email=${ADMIN_EMAIL}
    ...    password=${ADMIN_PASSWORD}
    ${response}=    POST On Session    lapor_ku    /api/auth/login    json=${body}
    ...    expected_status=any
    Skip If    ${response.status_code} != 200    Akun admin belum di-seed di database, jalankan seed script dulu
    ${json}=    Set Variable    ${response.json()}
    Should Be Equal As Strings    ${json}[user][role]    admin
    Set Suite Variable    ${ADMIN_TOKEN}    ${json}[token]
    Log    Token admin berhasil didapat

TC-INT-013 Admin Bisa Melihat Semua Laporan
    [Documentation]    Verifikasi admin bisa akses daftar laporan lintas user
    [Tags]    admin    reports
    Skip If    '${ADMIN_TOKEN}' == '${EMPTY}'    Token admin belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${ADMIN_TOKEN}
    ${response}=    GET On Session    lapor_ku    /api/reports/admin/all    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200
    ${json}=    Set Variable    ${response.json()}
    Should Contain    ${json}    data

TC-INT-014 Admin Bisa Melihat Statistik Laporan
    [Documentation]    Verifikasi endpoint stats mengembalikan breakdown bulan/kategori/status
    [Tags]    admin    stats
    Skip If    '${ADMIN_TOKEN}' == '${EMPTY}'    Token admin belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${ADMIN_TOKEN}
    ${response}=    GET On Session    lapor_ku    /api/reports/admin/stats    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200
    ${json}=    Set Variable    ${response.json()}
    Should Contain    ${json}    byMonth
    Should Contain    ${json}    byCategory
    Should Contain    ${json}    byStatus

# ════════════════════════════════════════════
# GRUP 4: ADMIN — WORKFLOW STATUS LAPORAN
# ════════════════════════════════════════════
TC-INT-015 Admin Update Status Ke In Progress Harus Berhasil
    [Documentation]    Verifikasi admin bisa mengubah status laporan
    [Tags]    admin    status
    Skip If    '${ADMIN_TOKEN}' == '${EMPTY}'    Token admin belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${ADMIN_TOKEN}
    ${body}=    Create Dictionary    status=in_progress
    ${response}=    PATCH On Session    lapor_ku    /api/reports/admin/${REPORT_ID}/status
    ...    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200

TC-INT-016 Admin Update Status Dengan Nilai Tidak Valid Harus Ditolak
    [Documentation]    Verifikasi validasi enum status
    [Tags]    admin    status    negative
    Skip If    '${ADMIN_TOKEN}' == '${EMPTY}'    Token admin belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${ADMIN_TOKEN}
    ${body}=    Create Dictionary    status=status_ngasal
    ${response}=    PATCH On Session    lapor_ku    /api/reports/admin/${REPORT_ID}/status
    ...    json=${body}    headers=${headers}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    400

TC-INT-017 Mahasiswa Tidak Boleh Edit Laporan Yang Sudah In Progress
    [Documentation]    Verifikasi laporan terkunci dari edit setelah diproses admin
    [Tags]    reports    update    negative
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary    title=Coba Edit Setelah In Progress
    ${response}=    PATCH On Session    lapor_ku    /api/reports/${REPORT_ID}
    ...    json=${body}    headers=${headers}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    403

TC-INT-018 Admin Update Status Ke Resolved Harus Berhasil
    [Documentation]    Verifikasi laporan bisa diselesaikan admin, prasyarat untuk uji feedback
    [Tags]    admin    status
    Skip If    '${ADMIN_TOKEN}' == '${EMPTY}'    Token admin belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${ADMIN_TOKEN}
    ${body}=    Create Dictionary    status=resolved
    ${response}=    PATCH On Session    lapor_ku    /api/reports/admin/${REPORT_ID}/status
    ...    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200

# ════════════════════════════════════════════
# GRUP 5: FEEDBACK & RATING
# ════════════════════════════════════════════
TC-INT-019 Buat Laporan Kedua Untuk Uji Feedback Pada Status Pending
    [Documentation]    Setup data: laporan baru berstatus pending untuk uji penolakan feedback
    [Tags]    reports    create
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary
    ...    title=Laporan Kedua Untuk Uji Feedback
    ...    description=Masih berstatus pending
    ...    category=Keamanan
    ...    latitude=${-7.5566}
    ...    longitude=${110.7797}
    ${response}=    POST On Session    lapor_ku    /api/reports
    ...    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    201
    Set Suite Variable    ${REPORT_ID2}    ${response.json()}[data][id]

TC-INT-020 Feedback Untuk Laporan Berstatus Pending Harus Ditolak
    [Documentation]    Verifikasi feedback hanya boleh untuk laporan resolved
    [Tags]    feedback    negative
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    Skip If    '${REPORT_ID2}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary    report_id=${REPORT_ID2}    rating=${5}    comment=Harusnya ditolak
    ${response}=    POST On Session    lapor_ku    /api/feedbacks
    ...    json=${body}    headers=${headers}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    403

TC-INT-021 Submit Feedback Untuk Laporan Resolved Harus Berhasil
    [Documentation]    Verifikasi alur utama pemberian rating & komentar
    [Tags]    feedback
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary
    ...    report_id=${REPORT_ID}    rating=${5}    comment=Pelayanan cepat, dites Robot Framework
    ${response}=    POST On Session    lapor_ku    /api/feedbacks
    ...    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    201

TC-INT-022 Rating Di Luar Rentang 1-5 Harus Ditolak
    [Documentation]    Verifikasi validasi nilai rating
    [Tags]    feedback    negative
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${body}=    Create Dictionary    report_id=${REPORT_ID}    rating=${9}
    ${response}=    POST On Session    lapor_ku    /api/feedbacks
    ...    json=${body}    headers=${headers}    expected_status=any
    Should Be Equal As Integers    ${response.status_code}    400

TC-INT-023 Cek Status Feedback Untuk Laporan Yang Sudah Dinilai
    [Documentation]    Verifikasi endpoint check mendeteksi feedback yang sudah ada
    [Tags]    feedback
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${response}=    GET On Session    lapor_ku    /api/feedbacks/check/${REPORT_ID}
    ...    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200
    ${json}=    Set Variable    ${response.json()}
    Should Be Equal    ${json}[hasFeedback]    ${True}

TC-INT-024 Lihat Ulasan Komunitas Harus Kembalikan Statistik Rating
    [Documentation]    Verifikasi endpoint publik daftar feedback + rata-rata rating
    [Tags]    feedback    community
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${response}=    GET On Session    lapor_ku    /api/feedbacks/all    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200
    ${json}=    Set Variable    ${response.json()}
    Should Contain    ${json}    data
    Should Contain    ${json}    stats

# ════════════════════════════════════════════
# GRUP 6: CLEANUP
# ════════════════════════════════════════════
TC-INT-025 Admin Bisa Hapus Laporan Milik Siapapun
    [Documentation]    Verifikasi admin punya hak hapus lintas user, sekaligus cleanup data uji
    [Tags]    admin    delete
    Skip If    '${ADMIN_TOKEN}' == '${EMPTY}'    Token admin belum tersedia, skip TC ini
    Skip If    '${REPORT_ID2}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${ADMIN_TOKEN}
    ${response}=    DELETE On Session    lapor_ku    /api/reports/${REPORT_ID2}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200

TC-INT-026 Hapus Laporan Pertama Sebagai Cleanup Akhir
    [Documentation]    Cleanup data uji milik mahasiswa
    [Tags]    reports    delete
    Skip If    '${TOKEN}' == '${EMPTY}'    Token belum tersedia, skip TC ini
    Skip If    '${REPORT_ID}' == '${EMPTY}'    Report ID belum tersedia, skip TC ini
    ${headers}=    Create Dictionary    Authorization=Bearer ${TOKEN}
    ${response}=    DELETE On Session    lapor_ku    /api/reports/${REPORT_ID}    headers=${headers}
    Should Be Equal As Integers    ${response.status_code}    200
