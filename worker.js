// Vanhat osoitteet rantakadunlounas.aihio.fyi ja ratinanlounas.aihio.fyi.
//
// Väliaikainen silta (12/2026): sivut ja data tulevat ruokis-Workerista (repo
// totonounordic-alt/ruokis), jotta molemmissa osoitteissa on sama sivu ja sama data.
// Pyynnöt välitetään service bindingin kautta (wrangler.jsonc: services RUOKIS):
//   /                -> ruokis /kokkola tai /ratina (osoitteen mukaan)
//   /kokkola, /vaasa -> sama polku ruokisissa (toimipisteen valitsin)
//   /lounasdata*.json-> ruokisin data/kokkola.json ja data/ratina.json (vanhat datan osoitteet)
// Kun domainit siirretään ruokis-Workerille, ruokis ohjaa ne pysyvästi osoitteeseen
// ruokis.aihio.fyi/<toimipiste>, ja tämä Worker voidaan poistaa.
const HOME = {
  "rantakadunlounas.aihio.fyi": "kokkola",
  "ratinanlounas.aihio.fyi": "ratina",
};
const OLD_DATA = {
  "/lounasdata.json": "/data/kokkola.json",
  "/lounasdata-tampere.json": "/data/ratina.json",
};
// ruokis-Workerin osoite, jossa ruokis-verkoston polut ovat käytössä (sites.json: fallbackHosts).
// Service binding ei tee DNS-hakua; osoite kertoo vain ruokis-Workerille, mitä toimipisteitä saa näyttää.
const UPSTREAM = "pinninkatu.aihio.fyi";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const home = HOME[url.hostname] || (url.hostname.startsWith("ratinanlounas.") ? "ratina" : "kokkola");
    let path = url.pathname;
    if (path === "/" || path === "/index.html" || path === "/tampere" || path === "/tampere/" || path === "/tampere/index.html") {
      path = "/" + home;
    }
    path = OLD_DATA[path] || path;
    const target = new URL(path + url.search, `https://${UPSTREAM}`);
    const res = await env.RUOKIS.fetch(new Request(target, request));
    // Uudelleenohjaukset pidetään tässä osoitteessa
    const location = res.headers.get("location");
    if (location && location.includes(UPSTREAM)) {
      const headers = new Headers(res.headers);
      headers.set("location", location.replace(`https://${UPSTREAM}`, url.origin));
      return new Response(res.body, { status: res.status, headers });
    }
    return res;
  },
};
