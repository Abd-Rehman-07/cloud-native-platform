async function getJson(url) {
  const res = await fetch(url);
  return { ok: res.ok, body: await res.json() };
}

function setText(id, text) {
  document.getElementById(id).textContent = text;
}

async function loadInfo() {
  try {
    const front = await getJson('/info');
    setText('frontend-host', front.body.hostname);

    const back = await getJson('/api/backend-info');
    setText('backend-host', back.ok ? back.body.hostname : 'unreachable');
    setText('backend-uptime', back.ok ? `${back.body.uptimeSeconds}s` : '-');
  } catch {
    setText('backend-host', 'unreachable');
  }
}

document.getElementById('greet-form').addEventListener('submit', async (event) => {
  event.preventDefault(); // stop the browser from reloading the page
  const name = document.getElementById('name').value;
  const result = document.getElementById('greeting');

  try {
    const { ok, body } = await getJson(`/api/greeting?name=${encodeURIComponent(name)}`);
    result.textContent = ok
      ? `${body.message} (answered by ${body.servedBy})`
      : body.message || 'Something went wrong.';
    result.className = ok ? 'result' : 'result error';
  } catch {
    result.textContent = 'Could not reach the server.';
    result.className = 'result error';
  }
});

loadInfo();
