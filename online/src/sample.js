// An original ASCII-only, one-page PDF. Offsets are byte offsets because all strings are ASCII.
export function sampleFile() {
  const stream = 'BT /F1 24 Tf 60 720 Td (ParseFloe sample document) Tj 0 -36 Td /F1 12 Tf (Document parsing at the edge.) Tj ET\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'
  ];
  let pdf='%PDF-1.4\n'; const offsets=[0];
  for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
  const xref=pdf.length;
  pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n';
  for(const off of offsets.slice(1))pdf+=String(off).padStart(10,'0')+' 00000 n \n';
  pdf+='trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return new File([pdf],'parsefloe-sample.pdf',{type:'application/pdf'});
}
