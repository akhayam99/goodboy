type Params = {
  readonly value: string;
};

export const pageTypeScript = ({ value }: Params) =>
  `<script>window.dataLayer=window.dataLayer||[];window.dataLayer.push({page_type:${JSON.stringify(value)}});</script>`;
