import AppKit
var fonts:[String:Any]=[:]
for (f,k) in [("AvenirNext-DemiBold","demi"),("AvenirNext-Medium","med"),("ArialRoundedMTBold","round")] {
  let font=CTFontCreateWithName(f as CFString,100,nil); var set:[String:Any]=[:]
  for s in (32..<127).map({String(UnicodeScalar(UInt8($0)))})+["−","×","“","”","’","…"] {
    var u=Array(s.utf16); var g=[CGGlyph](repeating:0,count:u.count); CTFontGetGlyphsForCharacters(font,&u,&g,u.count)
    var a=CGSize.zero; CTFontGetAdvancesForGlyphs(font,.horizontal,&g,&a,1); var d=""
    func p(_ q:CGPoint)->String{String(format:"%.1f %.1f",q.x,-q.y)}
    CTFontCreatePathForGlyph(font,g[0],nil)?.applyWithBlock{ e in let q=e.pointee.points
      switch e.pointee.type { case .moveToPoint: d+="M"+p(q[0]); case .addLineToPoint: d+="L"+p(q[0]); case .addQuadCurveToPoint: d+="Q"+p(q[0])+" "+p(q[1]); case .addCurveToPoint: d+="C"+p(q[0])+" "+p(q[1])+" "+p(q[2]); default: d+="Z" } }
    set[s]=["w":Double(a.width),"d":d] }
  fonts[k]=set }
print(String(data:try! JSONSerialization.data(withJSONObject:fonts),encoding:.utf8)!)
