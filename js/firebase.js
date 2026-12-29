// Sambungan ke Firebase. Proyeknya sama dengan MS CLUB sehingga akun dan data atlet langsung terbaca.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { initializeAppCheck, ReCaptchaV3Provider } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig, appCheckSiteKey } from './firebase-config.js';

// Diberi nama sendiri supaya sesi login ujian terpisah dari MS CLUB, walaupun keduanya di domain github.io yang sama.
export const app = initializeApp(firebaseConfig, 'ujian');
if (appCheckSiteKey) initializeAppCheck(app, { provider: new ReCaptchaV3Provider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
export const auth = getAuth(app);
export const db = getFirestore(app);

// Aplikasi kedua: membuatkan akun orang lain tanpa mengeluarkan admin/panitia dari sesinya.
let kedua = null;
export function authKedua() { if (!kedua) { const a = initializeApp(firebaseConfig, 'ujian-buat-akun'); if (appCheckSiteKey) initializeAppCheck(a, { provider: new ReCaptchaV3Provider(appCheckSiteKey), isTokenAutoRefreshEnabled: true }); kedua = getAuth(a); } return kedua; }

export * from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
export * from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
