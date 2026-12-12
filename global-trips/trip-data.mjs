// The planner and the diary use the same version of this page's trip.
let pending;
export function loadTrip(source) {
  return pending ??= fetch(source, {cache:'no-cache'}).then(response => {
    if (!response.ok) throw new Error(`Trip Data 读取失败 (${response.status})`);
    return response.json();
  }).catch(error => {
    pending = null;
    throw error;
  });
}
