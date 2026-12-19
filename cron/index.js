// Na svakih 15 minuta javi sajtu da oslobodi istekle termine, pročita Booking i Airbnb i pošalje emailove koji čekaju
export default {
  async scheduled(_dogadjaj, env) {
    const r = await fetch(env.CILJ, { method: "POST", headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
    if (!r.ok) throw new Error(`posao: ${r.status}`);
  },
};
