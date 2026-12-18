import { getStats, type Province } from './spots';

export function downloadFile(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSpotList(groups: Province[]) {
  const time = new Date().toLocaleString('zh-CN');
  const { provinces, cities, spots } = getStats(groups.flatMap(group => group.list));
  const sections = groups.map(group => `
    <section>
      <h2>${escapeText(group.province)}（${group.list.length} 个景点）</h2>
      <ul>${group.list.map(spot => `
        <li>
          <strong>${escapeText(spot.name)}</strong>
          <span>${escapeText([spot.city || group.province, spot.district].filter(Boolean).join(' · '))}</span>
          <span>${spot.status === 'visited' ? '已去过' : '想去'}${spot.date ? ' · ' + escapeText(spot.date) : ''}</span>
          <code>${spot.lat.toFixed(4)}, ${spot.lng.toFixed(4)}</code>
        </li>`).join('')}
      </ul>
    </section>`).join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>我的旅行地图</title>
  <style>
    body { margin: 0; min-height: 100vh; font-family: system-ui, sans-serif; color: #1f2937; background: linear-gradient(#f8fafc, #e8eef4); }
    main { max-width: 900px; margin: auto; padding: 40px 20px; }
    header, footer { text-align: center; color: #6b7280; }
    h1, h2 { color: #4a7b9d; }
    h2 { margin: 0 0 16px; font-size: 1.1rem; }
    .stats { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin: 24px 0; }
    .stats span, section { padding: 20px; border-radius: 16px; background: #fff; box-shadow: 0 4px 12px #0001; }
    section { margin-bottom: 20px; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 16px; padding: 12px; margin-top: 8px; background: #f8fafc; border-radius: 10px; overflow-wrap: anywhere; }
    li span, code { color: #4b5563; }
    code { margin-left: auto; }
  </style>
</head>
<body>
  <main>
    <header><h1>我的旅行地图</h1><p>导出于 ${escapeText(time)}</p></header>
    <div class="stats"><span>${provinces} 省份</span><span>${cities} 城市</span><span>${spots} 景点</span></div>
    ${sections}
    <footer>Travel Map</footer>
  </main>
</body>
</html>`;
}

function escapeText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
