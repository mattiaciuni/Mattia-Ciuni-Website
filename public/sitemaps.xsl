<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
  exclude-result-prefixes="s xhtml image">
  <xsl:output method="html" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title>
          <xsl:choose>
            <xsl:when test="s:sitemapindex">Sitemap index — Mattia Ciuni</xsl:when>
            <xsl:otherwise>Sitemap — Mattia Ciuni</xsl:otherwise>
          </xsl:choose>
        </title>
        <link rel="stylesheet" href="/sitemaps.css"/>
      </head>
      <body>
        <main class="wrap">
          <header class="head">
            <p class="eyebrow">
              <xsl:choose>
                <xsl:when test="s:sitemapindex">Sitemap index</xsl:when>
                <xsl:otherwise>XML sitemap</xsl:otherwise>
              </xsl:choose>
            </p>
            <h1>Mattia Ciuni</h1>
            <p class="lede">
              <xsl:choose>
                <xsl:when test="s:sitemapindex">
                  <xsl:value-of select="count(s:sitemap)"/> child sitemaps, generated from the same public content registry as the website.
                </xsl:when>
                <xsl:otherwise>
                  <xsl:value-of select="count(s:url)"/> URLs. Canonical base: https://mattiaciuni.com. Latest modification in this sitemap:
                  <xsl:for-each select="s:url/s:lastmod">
                    <xsl:sort order="descending"/>
                    <xsl:if test="position()=1"><strong><xsl:value-of select="."/></strong></xsl:if>
                  </xsl:for-each>.
                </xsl:otherwise>
              </xsl:choose>
            </p>
          </header>
          <nav class="nav" aria-label="Sitemaps">
            <a href="/sitemap.xml">Index</a>
            <a href="/sitemap-home.xml">Core</a>
            <a href="/sitemap-thoughts.xml">Thoughts</a>
            <a href="/sitemap-notes.xml">Notes</a>
            <a href="/sitemap-feedback.xml">Feedback</a>
            <a href="/news-sitemap.xml">News</a>
          </nav>
          <xsl:choose>
            <xsl:when test="s:sitemapindex">
              <ul class="cards">
                <xsl:for-each select="s:sitemap">
                  <xsl:sort select="s:lastmod" order="descending"/>
                  <li class="card">
                    <a href="{s:loc}"><xsl:value-of select="s:loc"/></a>
                    <span class="meta">lastmod <xsl:value-of select="s:lastmod"/></span>
                  </li>
                </xsl:for-each>
              </ul>
            </xsl:when>
            <xsl:otherwise>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">URL</th>
                      <th scope="col">Last modified</th>
                      <th scope="col">Change</th>
                      <th scope="col">Priority</th>
                      <th scope="col">Translations</th>
                      <th scope="col">Images</th>
                    </tr>
                  </thead>
                  <tbody>
                    <xsl:for-each select="s:url">
                      <xsl:sort select="s:loc"/>
                      <tr>
                        <td class="url"><a href="{s:loc}"><xsl:value-of select="s:loc"/></a></td>
                        <td class="num"><xsl:value-of select="s:lastmod"/></td>
                        <td><xsl:value-of select="s:changefreq"/></td>
                        <td class="num"><xsl:value-of select="s:priority"/></td>
                        <td class="langs">
                          <xsl:for-each select="xhtml:link[@rel='alternate']">
                            <span class="lang"><xsl:value-of select="@hreflang"/></span>
                          </xsl:for-each>
                        </td>
                        <td class="num"><xsl:value-of select="count(image:image)"/></td>
                      </tr>
                    </xsl:for-each>
                  </tbody>
                </table>
              </div>
            </xsl:otherwise>
          </xsl:choose>
          <footer class="foot">
            <p>Raw XML is served for search engines and other machines. This page is an optional XSL view of the same file.</p>
          </footer>
        </main>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
