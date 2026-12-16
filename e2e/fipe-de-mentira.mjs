import { createServer } from "node:http";

/** A FIPE dos testes: três veículos, e um ano que sempre falha. Só escuta neste computador. */
const um = (code, name) => ({ code, name });
const preco = (brand, model, modelYear, price) =>
  ({ brand, model, modelYear, price, referenceMonth: "dezembro de 2026" });
const CRETA = "/cars/brands/26/models/8001/years";
const X2 = "/cars/brands/7/models/9001/years";
const BIZ = "/motorcycles/brands/80/models/5001/years";
const RESPOSTAS = {
  "/cars/brands": [um("7", "BMW"), um("26", "Hyundai")],
  "/cars/brands/26/models": [um("8001", "Creta Attitude 1.6 16V Flex Aut.")],
  [CRETA]: [um("2018-5", "2018 Flex"), um("2019-5", "2019 Flex")],
  [`${CRETA}/2018-5`]: preco("Hyundai", "Creta Attitude 1.6 16V Flex Aut.", 2018, "R$ 77.829,00"),
  "/cars/brands/7/models": [um("9001", "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut")],
  [X2]: [um("2021-5", "2021 Flex")],
  [`${X2}/2021-5`]: preco("BMW", "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut", 2021, "R$ 167.368,00"),
  "/motorcycles/brands": [um("80", "HONDA")],
  "/motorcycles/brands/80/models": [um("5001", "BIZ 125/125i Flex")],
  [BIZ]: [um("2022-5", "2022 Flex")],
  [`${BIZ}/2022-5`]: preco("HONDA", "BIZ 125/125i Flex", 2022, "R$ 16.890,00"),
};

createServer((req, res) => {
  const corpo = RESPOSTAS[req.url ?? ""];
  res.writeHead(corpo ? 200 : 500, { "content-type": "application/json" });
  res.end(JSON.stringify(corpo ?? { erro: "fora do ar" }));
}).listen(4010, "127.0.0.1");
