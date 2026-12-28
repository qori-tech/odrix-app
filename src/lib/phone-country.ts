export const CALLING_CODES: Record<string, string> = {
  AR:'54', BO:'591', BR:'55', CL:'56', CO:'57', CR:'506', CU:'53', EC:'593',
  SV:'503', ES:'34', US:'1', GT:'502', HN:'504', MX:'52', NI:'505', PA:'507',
  PY:'595', PE:'51', PR:'1', DO:'1', UY:'598', VE:'58',
};

/** Accept international pastes without repeating the selected calling code. */
export function readPhoneInput(value:string, country:string) {
  const digits=value.replace(/\D/g,'');
  const international=value.trim().startsWith('+')||value.trim().startsWith('00');
  const full=value.trim().startsWith('00')?digits.slice(2):digits;
  if(international){
    const match=Object.entries(CALLING_CODES)
      .sort(([a,codeA],[b,codeB])=>codeB.length-codeA.length||(a===country?-1:b===country?1:0))
      .find(([,prefix])=>full.startsWith(prefix));
    if(match)return {country:match[0],national:full.slice(match[1].length)};
    // Preserve unsupported international numbers so they can be corrected, never reinterpret them.
    return {country:'',national:`+${full}`};
  }
  return {country,national:digits};
}

export function internationalPhone(country:string,national:string):string {
  if(!national)return '';
  const prefix=CALLING_CODES[country];
  return prefix?`+${prefix}${national.replace(/\D/g,'')}`:national;
}
