import setup_prefooter from "../../components/prefooter.js";

export default async function main() {
  await setup_prefooter();

  console.log("webpage module initialized");
};