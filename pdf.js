// Draw each A4 page locally so names, currency and addresses use browser fonts.
function invoicePages(){
  const pages=[]
  let canvas,ctx,y
  function newPage(){
    canvas=document.createElement('canvas')
    canvas.width=1240
    canvas.height=1754
    pages.push(canvas)
    ctx=canvas.getContext('2d')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,1240,1754)
    ctx.fillStyle='#28583e'
    ctx.fillRect(70,65,1100,7)
    y=125
  }
  function divider(position){
    ctx.fillStyle='#91a699'
    ctx.fillRect(72,position,1096,2)
  }
  function line(text,size=24,bold=false,align="left",x=72,width=1090,{italic=false,advance=size*1.5}={}){
    const font=(italic?'italic ':'')+(bold?'bold ':'')+size+(text===supplier?'px Georgia':'px Arial')
    ctx.font=font
    let buffer=''
    function flush(){
      if(y>1650)newPage()
      ctx.font=font
      ctx.fillStyle='#243b30'
      ctx.textAlign=align
      ctx.fillText(buffer,x,y)
      y+=advance
      buffer=''
    }
    for(const word of String(text).split(/\s+/)){
      if(buffer && ctx.measureText(buffer+' '+word).width>width)flush()
      if(buffer)buffer+=' '
      for(const char of word){
        if(ctx.measureText(buffer+char).width>width)flush()
        buffer+=char
      }
    }
    flush()
  }
  newPage()
  line('TAX INVOICE',23,true,'center',620,1090,{advance:56})
  line(supplier,46,true,'center',620,1090,{advance:40})
  line(locationText,24,false,'center',620)
  line('GSTIN: 06APNPK2355L1ZK · Haryana (06)',24,false,'center',620,1090,{italic:true})
  line('Mob: 9999456261, 7982740035',24,false,'center',620)
  const invoiceY=y
  line('Invoice # '+val('num'),26,true)
  y=invoiceY
  line(formattedDate(),26,false,'right',1168)
  const gap=20*0.75*canvas.width/595
  const column=(1096-gap)/2
  divider(y-5)
  const top=y+30
  let bottom=top
  for(const [heading,address,x] of [['Billed to',val('address'),72],['Shipped to',shipping(),72+column+gap]]){
    y=top
    for(const text of [heading,val('customer'),address,'GSTIN '+val('gstin'),'State code: '+(heading==='Billed to'?val('state'):shippingState())]){
      line(text,24,text===heading,'left',x,column)
    }
    bottom=Math.max(bottom,y)
  }
  divider(bottom)
  y=bottom
  y+=25
  const {lines,summary}=invoice()
  const widths=[77,381,100,100,195,244]
  const headings=['Sl. No.','Goods description','Qty','Unit','Rate','Amount']
  function wrap(value,width){
    const rows=[]
    let current=''
    for(const word of String(value).split(/\s+/)){
      if(current && ctx.measureText(current+' '+word).width>width){rows.push(current);current=''}
      if(current)current+=' '
      for(const char of word){
        if(ctx.measureText(current+char).width>width){rows.push(current);current=''}
        current+=char
      }
    }
    rows.push(current)
    return rows
  }
  function cells(columns,header=false){
    const height=Math.max(...columns.map(col=>col.length))*30+16
    let x=72
    columns.forEach((column,i)=>{
      ctx.font=(header?'bold ':'')+'22px Arial'
      if(header){ctx.fillStyle='#eef3ed';ctx.fillRect(x,y,widths[i],height)}
      ctx.strokeStyle='#99ac9f'
      ctx.strokeRect(x,y,widths[i],height)
      const right=i>=4
      ctx.textAlign=right?'right':'left'
      ctx.fillStyle='#243b30'
      column.forEach((text,j)=>ctx.fillText(text,right?x+widths[i]-9:x+9,y+30+j*30))
      x+=widths[i]
    })
    y+=height
  }
  function tableHeader(){cells(headings.map(text=>[text]),true)}
  if(y>1550)newPage()
  tableHeader()
  lines.forEach(([description,qty,unit,rate,amount],i)=>{
    ctx.font='22px Arial'
    let columns=[i+1,description,qty,unit,rate,money(amount)].map((v,j)=>wrap(v,widths[j]-18))
    const length=Math.max(...columns.map(col=>col.length))
    if(length*30+16>1650-y && y>171){newPage();tableHeader()}
    while(columns.some(col=>col.length)){
      const capacity=Math.floor((1650-y-16)/30)
      if(capacity<1){newPage();tableHeader();continue}
      cells(columns.map(col=>col.splice(0,capacity)))
    }
  })
  const words=amountInWords(summary.at(-1)[1])
  const terms=[
    '1. Do not deduct the bill amount unless confirmed by us.',
    '2. Our responsibility cease when the goods leave our godown.',
    '3. Subject to Gurgaon jurisdiction only.'
  ]
  if(y+435>1650)newPage()
  y+=42
  const summaryTop=y
  line('Amount in words',23,true,'left',72,530,{italic:true})
  line(words,21,false,'left',72,530,{italic:true})
  y+=12
  line('Terms & conditions',23,true)
  terms.forEach(term=>line(term,20,false,'left',72,530))
  const notesEnd=y
  y=summaryTop
  summary.forEach(([key,n],i)=>{
    const rowY=y
    const total=i===summary.length-1
    if(total){ctx.fillStyle='#e7efe6';ctx.fillRect(636,y-28,532,48)}
    line(key,23,total,'left',645,250)
    y=rowY
    line(money(n),23,true,'right',1160,270)
    y+=12
  })
  y=Math.max(notesEnd,y)+32
  if(y+225>1650)newPage()
  divider(y-30)
  const footerTop=y
  line('For '+supplier,24,true,'right',1168,450)
  y+=48
  line('Authorised signatory',24,false,'right',1168)
  y=footerTop
  line('Bank details',24,true)
  bankRows().forEach(([label,value])=>{
    const rowTop=y
    line(label+':',22)
    y=rowTop
    line(value,22,false,'left',215,485)
  })
  return pages
}
// Each embedded JPEG occupies one PDF page. Offsets count bytes, including image data.
function makePdf(pages){
  const chunks=[], offsets=[0], encoder=new TextEncoder()
  let length=0
  function append(value){
    const bytes=typeof value==='string'?encoder.encode(value):value
    chunks.push(bytes)
    length+=bytes.length
  }
  function object(id,body){
    offsets[id]=length
    append(id+' 0 obj\n'+body+'\nendobj\n')
  }
  append('%PDF-1.4\n')
  object(1,'<< /Type /Catalog /Pages 2 0 R >>')
  object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>')
  pages.forEach((page,i)=>{
    const id=3+i*3
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Img '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>')
    const draw='q 595 0 0 842 0 0 cm /Img Do Q\n'
    object(id+1,'<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream')
    const bytes=Uint8Array.from(atob(page.toDataURL('image/jpeg',0.94).split(',')[1]),c=>c.charCodeAt(0))
    offsets[id+2]=length
    append((id+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n')
    append(bytes)
    append('\nendstream\nendobj\n')
  })
  const start=length
  append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
  offsets.slice(1).forEach(n=>append(String(n).padStart(10,'0')+' 00000 n \n'))
  append('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF')
  return new Blob(chunks,{type:'application/pdf'})
}
function amountInWords(paise){
  if(!Number.isSafeInteger(paise) || paise<0)return 'Amount outside supported range'
  const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
  const tens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
  function words(n){
    for(const [scale,name] of [[10000000,'crore'],[100000,'lakh'],[1000,'thousand'],[100,'hundred']]){
      if(n>=scale)return words(Math.floor(n/scale))+' '+name+(n%scale?' '+words(n%scale):'')
    }
    if(n<20)return small[n]
    return tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'')
  }
  const rupees=Math.floor(paise/100), fraction=paise%100
  const result=words(rupees)+(rupees===1?' rupee':' rupees')+(fraction?' and '+words(fraction)+(fraction===1?' paisa':' paise'):'')+' only'
  return result[0].toUpperCase()+result.slice(1)
}
