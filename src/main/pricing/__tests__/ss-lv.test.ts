import { describe, it, expect } from 'vitest'
import { parseSsLvListings, ssLvModelSlug } from '../sources/ss-lv'

// Row markup copied from a real ss.lv category page
const row = (id: string, title: string, region: string, storage: string, condition: string, price: string) => `
<tr id="tr_${id}"><td class="msga2 pp0"><input type=checkbox></td><td class="msga2"><a href="/msg/lv/x/${id}.html" id="im${id}"><img src="x.jpg"></a></td><td class=msg2><div class=d1><a data="abc" id="dm_${id}" class="am" href="/msg/lv/electronics/phones/mobile-phones/apple/iphone-12/${id}.html">${title}</a></div><div class="ads_region">${region}</div></td>
			<td class="msga2-o pp6"  nowrap c=1
				>${storage}</td>
			<td class="msga2-o pp6"  nowrap c=1
				>${condition}</td>
			<td class="msga2-o pp6"  nowrap c=1
				>${price}</td>
	</tr>`

describe('ssLvModelSlug', () => {
  it('maps app model names to ss.lv category slugs', () => {
    expect(ssLvModelSlug('iPhone 12')).toBe('iphone-12')
    expect(ssLvModelSlug('iPhone 13 Pro Max')).toBe('iphone-13-pro-max')
    expect(ssLvModelSlug('iPhone 14 Plus')).toBe('iphone-14-max')
    expect(ssLvModelSlug('iPhone SE (2nd generation)')).toBe('iphone-se')
  })
})

describe('parseSsLvListings', () => {
  it('parses priced listings and skips wanted/rent rows', () => {
    const html = [
      row('1', 'Pārdodu iPhone 12 ar 128 gb, labā stāvoklī.', 'Rīga', '128', 'lietota', '<span class="green bold">125</span>  €'),
      row('2', 'iPhone 12 jauns', 'Jelgava', '256', 'jauna', '<span class="green bold">1 050</span>  €'),
      row('3', 'Pērku iPhone 12', 'Rīga', '-', '-', 'pērku'),
      row('4', 'Iznomāju iPhone 12', 'Rīga', '128', 'lietota', '<span class="green bold">20</span>  €/mēn.')
    ].join('\n')

    const listings = parseSsLvListings(html)

    expect(listings).toHaveLength(2)
    expect(listings[0]).toEqual({
      source: 'ss.lv',
      title: 'Pārdodu iPhone 12 ar 128 gb, labā stāvoklī.',
      price: 125,
      currency: 'EUR',
      storageGb: 128,
      condition: 'used',
      location: 'Rīga',
      url: 'https://www.ss.lv/msg/lv/electronics/phones/mobile-phones/apple/iphone-12/1.html'
    })
    expect(listings[1]).toMatchObject({ price: 1050, condition: 'new', storageGb: 256 })
  })
})
