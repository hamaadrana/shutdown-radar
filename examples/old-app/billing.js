const LICENSE_API = 'https://api.lemonsqueezy.com/v1/licenses/validate';

export async function hasValidLicense(key) {
  const res = await fetch(LICENSE_API, {
    method: 'POST',
    body: new URLSearchParams({ license_key: key }),
  });
  return (await res.json()).valid === true;
}
