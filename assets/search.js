const query = document.querySelector('#query');
const statusLine = document.querySelector('#status');
const results = document.querySelector('#results');
async function startSearch() {
  const response = await fetch(query.dataset.index);
  if (!response.ok) throw new Error('index unavailable');
  const pages = await response.json();
  function render() {
    const term = query.value.trim().toLocaleLowerCase();
    const matches = term ? pages.filter(page =>
      (page.title + ' ' + page.content).toLocaleLowerCase().includes(term)) : [];
    statusLine.textContent = term ? `找到 ${matches.length} 篇文章` : '';
    results.replaceChildren(...matches.map(page => {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = page.permalink;
      link.textContent = page.title;
      row.append(link);
      return row;
    }));
  }
  query.value = new URLSearchParams(location.search).get('keyword') || query.value;
  query.addEventListener('input', render);
  render();
}
startSearch().catch(() => { statusLine.textContent = '搜索索引暂时无法加载，请刷新重试。'; });
