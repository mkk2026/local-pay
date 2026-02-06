export type GetPaymentLinkUrlInput = {
  paymentLinkId: string;
};

export const getPaymentLinkUrl = ({ paymentLinkId }: GetPaymentLinkUrlInput) => {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (!appUrl) return `/pay/${paymentLinkId}`;
  return `${appUrl}/pay/${paymentLinkId}`;
};

