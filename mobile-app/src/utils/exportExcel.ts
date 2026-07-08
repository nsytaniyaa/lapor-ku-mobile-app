import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { utils, write } from 'xlsx';

export interface ReportRow {
  id: number;
  title: string;
  category: string;
  status: string;
  description: string;
  latitude: string;
  longitude: string;
  user_name: string;
  created_at: string;
}

export const exportReportsToExcel = async (
  reports: ReportRow[],
  month: string,
  year: string
): Promise<void> => {
  const sorted = [...reports].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  const headers = [
    'No', 'Tanggal', 'Pelapor', 'Judul',
    'Deskripsi', 'Kategori', 'Latitude', 'Longitude', 'Status',
  ];

  const rows = sorted.map((r, index) => [
    index + 1,
    new Date(r.created_at).toLocaleDateString('id-ID', {
      day: '2-digit', month: '2-digit', year: 'numeric',
    }),
    r.user_name || '-',
    r.title,
    r.description || '-',
    r.category,
    parseFloat(r.latitude),
    parseFloat(r.longitude),
    r.status,
  ]);

  const wsData = [headers, ...rows];
  const ws = utils.aoa_to_sheet(wsData);

  ws['!cols'] = [
    { wch: 5 },  { wch: 14 }, { wch: 25 }, { wch: 30 },
    { wch: 35 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
  ];

  ws['!freeze'] = { xSplit: 0, ySplit: 1 };

  const borderStyle = {
    top:    { style: 'thin', color: { rgb: '000000' } },
    bottom: { style: 'thin', color: { rgb: '000000' } },
    left:   { style: 'thin', color: { rgb: '000000' } },
    right:  { style: 'thin', color: { rgb: '000000' } },
  };

  const totalRows = wsData.length;
  const totalCols = headers.length;

  for (let R = 0; R < totalRows; R++) {
    for (let C = 0; C < totalCols; C++) {
      const cellRef = utils.encode_cell({ r: R, c: C });
      if (!ws[cellRef]) ws[cellRef] = { v: '', t: 's' };
      ws[cellRef].s = {
        border: borderStyle,
        ...(R === 0 ? {
          font: { bold: true, color: { rgb: 'FFFFFF' } },
          fill: { fgColor: { rgb: '2563EB' } },
          alignment: { horizontal: 'center' },
        } : {
          fill: { fgColor: { rgb: R % 2 === 0 ? 'EFF6FF' : 'FFFFFF' } },
          alignment: { horizontal: C === 0 ? 'center' : 'left', wrapText: true },
        }),
      };
    }
  }

  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, `Laporan ${month} ${year}`);

  // type: 'base64' → file binary di-encode base64 dulu
  const wbout = write(wb, { type: 'base64', bookType: 'xlsx', cellStyles: true });

  const fileName = `laporan_${month}_${year}.xlsx`;
  const fileUri = FileSystem.documentDirectory + fileName;

  // WAJIB Base64 — bukan UTF8, karena xlsx adalah format binary
  await FileSystem.writeAsStringAsync(fileUri, wbout, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) throw new Error('Fitur berbagi tidak tersedia');

  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: `Export Laporan ${month}/${year}`,
    UTI: 'com.microsoft.excel.xlsx',
  });
};
