import type { PropsWithChildren } from 'react';
import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';

export default function RootHTML({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return <html {...htmlAttributes} lang="es"><head>
    <meta charSet="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
    <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
    <title>Odrix</title>
    <meta name="application-name" content="Odrix" />
    <meta name="apple-mobile-web-app-title" content="Odrix" />
    {headNodes}
    <ScrollViewStyleReset />
  </head><body {...bodyAttributes}>{children}{bodyNodes}</body></html>;
}
