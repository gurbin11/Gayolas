// Crea la clave VAPID del buzón (par de claves P-256) y la escribe en JSON (JWK) por la salida estándar.
// Solo la usa el despliegue la primera vez, para guardarla como secreto del Worker sin que pase por ningún sitio más.
const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const { x, y, d } = await crypto.subtle.exportKey("jwk", par.privateKey);
process.stdout.write(JSON.stringify({ x, y, d }));
