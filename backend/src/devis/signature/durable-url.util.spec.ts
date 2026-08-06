import { isDurablePublicUrl } from './durable-url.util';

describe('isDurablePublicUrl', () => {
  it.each([
    'https://app.monetiqflow.com',
    'https://crm.xr-technologie.com',
    'http://monetiqflow.fr',
  ])('accepte un domaine durable : %s', (value) => {
    expect(isDurablePublicUrl(value)).toBe(true);
  });

  it.each([
    ['machine locale', 'http://localhost:5173'],
    ['boucle IPv4', 'http://127.0.0.1:5173'],
    ['boucle IPv6', 'http://[::1]:5173'],
    ['réseau privé', 'http://192.168.1.70:5173'],
    ['réseau privé 10.x', 'http://10.0.0.4:5173'],
    ['réseau privé 172.x', 'http://172.20.0.5:5173'],
    ['tunnel VS Code', 'https://6klntb1j-5173.inc1.devtunnels.ms'],
    ['tunnel ngrok', 'https://abcd-1234.ngrok-free.app'],
    ['tunnel Cloudflare', 'https://silent-shoe.trycloudflare.com'],
  ])('refuse une adresse éphémère (%s)', (_libelle, value) => {
    expect(isDurablePublicUrl(value)).toBe(false);
  });

  it.each([
    ['vide', ''],
    ['relative', '/devis'],
    ['illisible', 'pas une url'],
  ])('refuse une adresse inexploitable (%s)', (_libelle, value) => {
    expect(isDurablePublicUrl(value)).toBe(false);
  });

  it('ne confond pas un domaine qui contient le nom d’un service de tunnel', () => {
    // Le motif doit ancrer la fin de l'hôte, sinon un domaine légitime tel que
    // celui-ci serait rejeté à tort.
    expect(isDurablePublicUrl('https://devtunnels.ms.monetiqflow.com')).toBe(
      true,
    );
  });
});
