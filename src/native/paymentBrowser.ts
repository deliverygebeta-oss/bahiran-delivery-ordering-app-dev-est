export async function openPaymentUrl(url: string) {
  window.location.assign(url);
}

export async function closePaymentBrowser() {
  return;
}
