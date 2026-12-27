(()=>{
const groups=[
['Gondor','#7398cb','aragorn|Aragorn|El retorno del rey','faramir|Faramir|Reservas de Ithilien','boromir|Boromir|El cuerno de Gondor'],
['Rohan','#7da268','theoden|Théoden|Señor de la Marca','eowyn|Éowyn|El sustento de Edoras','eomer|Éomer|Carga de los Rohirrim'],
['Elfos','#43ab9e','elrond|Elrond|Caminos de Rivendel','galadriel|Galadriel|Dones de Lórien','legolas|Legolas|Ojos del bosque'],
['Enanos','#b0815a','thorin|Thorin Escudo de Roble|La senda de Erebor','dain|Dáin Pie de Hierro|Tesoros de las Colinas','gimli|Gimli|Hacha de Durin'],
['Mordor','#df5835','sauron|Sauron|El dominio del Anillo','boca|Boca de Sauron|El precio de la lealtad','brujo|Rey Brujo de Angmar|Terror de Minas Morgul'],
['Isengard','#937bb1','saruman|Saruman|Las forjas de Orthanc','grima|Gríma Lengua de Serpiente|Palabras al oído','lurtz|Lurtz|Guardia de la Mano Blanca']];
const effects=['Tu próximo camino cuesta una madera menos.','Cambia un recurso por otro disponible en el banco.','Evita el próximo robo del Nazgûl.'];
window.Allies={groups,effects,forRealm(fid){
 return groups.find(g=>g[0].toLowerCase()===fid).slice(2).map(s=>s.split('|'));
}};
})();
