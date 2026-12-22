// The UI language of a request (for sorting by localized names). The client sends Accept-Language
// with the app's locale; ASP.NET Core's request localization reads the same header.
import type { H3Event } from 'h3'
import type { Language } from './catalog'

export function requestLanguage(event: H3Event): Language {
  return (getRequestHeader(event, 'accept-language') ?? '').trim().toLowerCase().startsWith('en') ? 'en' : 'ar'
}
