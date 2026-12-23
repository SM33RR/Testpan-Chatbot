export function isJunkKnowledgePage(page) {
  return /(?:^|\/)[^/]*sitemap[^/]*\.xml(?:$|[?#])/i.test(String(page?.url || ''));
}

export function cleanKnowledgePage(page) {
  let content = String(page?.content || '');
  const placeholderLines = [
    /^.*\bLorem Ipsum\b.*$/gim,
    /^.*\bdummy text of free available market\b.*$/gim,
    /^by D\. jhon shikon milon\s*$/gim
  ];
  placeholderLines.forEach(pattern => {
    content = content.replace(pattern, '');
  });

  if (page?.source_domain === 'testpanindia.com') {
    content = content
      .replace(/^-\s*121 King Street, Melbourne Australia\.\s*$/gim, '')
      .replace(/^-\s*\[Email:\s*consalti@example\.com\]\(mailto:consalti@example\.com\)\s*$/gim, '')
      .replace(/^-\s*\[Call Us:\s*\+36 \(0\) 1779 228 338\]\(tel:1779228338\)\s*$/gim, '');
  }

  if (page?.source_domain === 'bookmytestcenter.com') {
    content = content.replace(/^## Connecting All Your Daily Payment\s+Needs Easily With Bestkit\s*$/gim, '');
  }

  return {
    ...page,
    content: content.replace(/\n{3,}/g, '\n\n').trim()
  };
}
