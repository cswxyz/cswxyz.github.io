// the article's pipeline figure. build: typst compile pipeline.typ pipeline.svg
#set page(width: 560pt, height: 596pt, margin: 0pt, fill: white)
#set text(font: "New Computer Modern", size: 13pt)
#set par(leading: 0.45em)
#let node(x, y, w, h, title, sub, dash: false) = place(top + left, dx: (x - w / 2) * 1pt, dy: y * 1pt,
  rect(width: w * 1pt, height: h * 1pt, inset: 4pt, stroke: if dash { (thickness: 0.7pt, dash: "dashed") } else { 0.7pt },
    align(center + horizon)[*#title*#if sub != none [\ #text(size: 11.5pt, sub)]]))
#let path(..p) = {
  let p = p.pos()
  for i in range(p.len() - 1) {
    place(top + left, line(start: (p.at(i).at(0) * 1pt, p.at(i).at(1) * 1pt), end: (p.at(i + 1).at(0) * 1pt, p.at(i + 1).at(1) * 1pt), stroke: 0.7pt))
  }
}
#let arrow(..p) = {                       // ends downwards
  path(..p)
  let (x, y) = p.pos().last()
  place(top + left, polygon(fill: black, ((x - 3) * 1pt, (y - 7) * 1pt), ((x + 3) * 1pt, (y - 7) * 1pt), (x * 1pt, y * 1pt)))
}
#let note(x, y, t) = place(top + left, dx: x * 1pt, dy: y * 1pt, text(size: 11pt, style: "italic", t))

#place(top + left, dx: 200pt, dy: 4pt, block(width: 160pt, align(center)[Fight video, one camera]))
#arrow((280, 22), (280, 44))
#node(280, 44, 250, 42, "People", "D-FINE: boxer, referee, crowd")
#arrow((280, 86), (280, 114)); #note(288, 92, "boxes")
#node(280, 114, 250, 42, "Tracking", "Deep OC-SORT, DINOv2-S re-ID")
#arrow((280, 156), (280, 184)); #note(288, 162, "tracks")
#node(280, 184, 250, 42, "Identity", "red, blue, referee or nobody")
#path((280, 226), (280, 244)); #path((150, 244), (420, 244))
#arrow((150, 244), (150, 268)); #arrow((420, 244), (420, 268))
#note(50, 249, "both fighters’ crops")
#node(150, 268, 236, 58, "Punch detector", [RegNetY-002, TSM, BiGRU\ pixels only])
#node(420, 268, 212, 58, "Pose student", [aims the crop only,\ makes no calls], dash: true)
#arrow((210, 326), (210, 352), (250, 352), (250, 378)); #note(162, 356, "punch frame")
#arrow((420, 326), (420, 352), (330, 352), (330, 378)); #note(340, 356, "glove and head position")
#node(290, 378, 250, 42, "Contact clips", "three clips of 16 frames per punch")
#path((290, 420), (290, 436)); #path((205, 436), (435, 436))
#arrow((205, 436), (205, 458)); #arrow((435, 436), (435, 458))
#node(205, 458, 190, 42, "Landed or not", "MViTv2-S")
#node(435, 458, 190, 42, "Head or body", "VideoMAE ViT-S")
#arrow((205, 500), (205, 548)); #arrow((435, 500), (435, 548))
#arrow((60, 326), (60, 548)); #note(66, 524, "hand, type, time")
#node(280, 548, 500, 42, "Every punch", "who, when, which hand, type, target, landed")
