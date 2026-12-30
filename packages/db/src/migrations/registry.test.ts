import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeTestDatabase } from '../test-helpers/test-db';
import { migrate } from './runner';
import { migrations } from './index';

const MIGRATION_FILE = /^m(\d{3})-[a-z0-9-]+\.ts$/;

const versions = migrations.map((migration) => migration.version);

const fileVersions = (): ReadonlyArray<number> =>
  readdirSync(join(import.meta.dirname))
    .map((name) => MIGRATION_FILE.exec(name))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]))
    .sort((a, b) => a - b);

const SAMPLED_INTERMEDIATE_VERSIONS = 12;

type SampleIntermediateCountsParams = {
  readonly total: number;
  readonly sampleSize: number;
};

const sampleIntermediateCounts = ({
  total,
  sampleSize,
}: SampleIntermediateCountsParams): ReadonlyArray<number> => {
  const highest = total - 1;
  if (highest < 1) {
    return [];
  }
  const step = Math.max(1, Math.ceil(highest / sampleSize));
  const offset = 1 + (total % step);
  const sampled = new Set<number>([1, highest]);
  for (let count = offset; count <= highest; count += step) {
    sampled.add(count);
  }
  const ordered = [...sampled].sort((a, b) => a - b);
  if (ordered.length <= sampleSize + 1) {
    return ordered;
  }
  const withoutHighest = ordered.filter((count) => count !== highest);
  return [...withoutHighest.slice(0, sampleSize), highest];
};

const schemaOf = async (db: Database): Promise<ReadonlyArray<string>> => {
  const rows = await db.select<{ readonly sql: string | null }>(
    "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'",
  );
  return rows
    .map((row) => (row.sql ?? '').replace(/\s+/g, ' ').trim())
    .sort((a, b) => a.localeCompare(b));
};

const SHIPPED_MIGRATION_SQL_SHA256: Readonly<Record<number, string>> = {
  1: 'b97d6ff342d2f9287015ff20d3c4b1fb6b0a1c2f08008912c3ca884dc503f2d2',
  2: '72113f777b7e174446048c326ad1b6df15723b759996a92b1b4a92aa2775a21e',
  3: 'dd1f8a67d535cdbc8033a4c1a3168a3991a9cd7fcaf713fba51510fd073ebc0a',
  4: '3329cc5fc5e781d62d623750b006580f5e3ba76c9487883196fcc441e9c9de41',
  5: 'abd7b84a4120771a494eed5e1fc74e96533f32f6adad572e292aca242e708db6',
  6: '200d42382c788cd346125f94183a296f035a3f2964ace81884438742d7514cc0',
  7: '57c0806eab4846aacd775df76610bb60989a2c718b102e1aeba20544a3d24039',
  8: 'd70f5ab4348f8538920d4f46c6bf24076b38017fba63b314a7cd4b5152e8f809',
  9: '4b879ab59d1243e49265f2c518524ea139557e4d7e8af8360f418718d90686f2',
  10: '0f85495a685663ef59a87f4e30782c90cd10a275560adfc2544e2782ee74d4a4',
  11: '99e50f05d995300c34dd02f8a6ada7db4c2d3ce9aa0f261e5cf70b6fba40937d',
  12: 'bf99bee5c278cb0314e334f93c709683b9d3aa477f3d1af9f65e9e1174bc1ffe',
  13: '1709f64f344e06cbbd7b29caa70bc18c5e8ff69245fe381dd3175525131c1f19',
  14: '6b307937051c2bf51ee239ebb5df37baee21b72c435deadbd15c0e2f83ea5bbd',
  15: '8ab179b0e50a8604200f47432faa09a74ac9433a21be271da47817ebd0d9724e',
  16: '56a4827f894ec9374ebe2ec7c120635c68e5277445505fe56e4e8aa7ea2efd06',
  17: 'a98cbf762a84c1e89f53dd6b164799611c718315ce1b32bafd5066ca4bd185e6',
  18: '6fe6f740f02080db977dd4b6694da87ba9de383ffcd0f3e883a681d1c44d3cad',
  19: '56dc35c406088c26f45c6432319b29094987fbc0ad4597c16f97592f7ab49345',
  20: 'fcaec8142a7972c012329e361df9e782ccea832709e4a9dd07828452e09e8ec9',
  21: 'c7300c6710c08ee057df532925d9e099ba3e83e96eba64769d81ae673d00dc58',
  22: 'c920f1980b571f07fc17fb5db294194704b3626eb14ab8fdacfe5fe854928f6b',
  23: '2325baac2b7a763d57b70787804bf6a7790b626da246dcdcc75ca5322b3b7806',
  24: 'baef5b3f09c39ef3abb1b344e91fc5c3e47a2390c44e23ccfb5ff7f22ee171a0',
  25: 'f0ec87d2b7af989eac02cd257fec4d2504026f6748a728e8fe81f793cc12f889',
  26: 'f7c5e607906005345015afaaea73db59a4f4e13d5a4bb9e6a24848a386ffd64f',
  27: 'a1785f430070e64b2b74e4a6d4def05da3b1b1208b8c5d677a00f3847d8a8b04',
  28: '4c0f078a359638b6c9c75609bd3ab66ccf10f5f1e7c7ae06f33c58faec52ea69',
  29: 'c04be6cb1fd607fba57b51c30a8df31cdc4962887468981e7a7c2184f27d16aa',
  30: '587f59cc9c0b89948725d358ef54a2098769d82de57a6e1f9e12b97767230e5b',
  31: '05c0845b8cb713da0ce213ab8976b412ae7ca9829ff0a86669d1c50e898b10fe',
  32: '985de15731c6dbd5d5d91b7e3f8a04bec903125951e887ca30ce64c50086f55f',
  33: '4cd3f3ef108f3134153838a9eb6cd58738becff8e36498f2fcab69354d0153a3',
  34: '0640f8a93ef2787c7769d8ae0e3ad2cb894de2932b7e311aa26b1ed697aef169',
  35: '5355860bbe6fdd2f6891521b02253f8ec53ecc780627bde5498bad192c7ad861',
  36: '33c0c6e3087c7d6d9661f9f0282c217beeb525a1f97aa638563364ed63d32298',
  37: '3f0400e73e278ee5b3b74c64f943cec376f7b21b71a9f85c2a3575c6ab0c45c4',
  38: 'fe61a8c12be223499d87b9a74ce570425e2f0b0642dccb96de4bf3741159caf5',
  39: '74ee82b338f5a7699eae643f1526c5031482ea43d55eb44383fd5c35857f841d',
  40: '3d5a8370aa6a4a4a8fbb463138d282f7de641ba31ec551670d5be98085f0d6c5',
  41: '43a2a55e8ed755b94193770ed80cb5f744910c07de4f9bff8807c4cd11d77e8d',
  42: '2184b73ea2690098bab63e6ee2e6f108b28a0f68325d17f7f03c53f9323f192f',
  43: 'fbdf3e66e0576f2c1d32a907d5ac015321a059a54ed25d5e7cedc7b722fb2206',
  44: 'c58f16154ae8c52e022b646a3c0b31eb32ddce1cd0af742ef3376ef91e9a6adc',
  45: 'c185035214e6b1456c7fa28d189d114efdffefcccf87a5b563a4b2f6401ed105',
  46: '6b282bf18df9f21f0f5ce23a4ff6104cfb596c7162a7821959cd0dca984d4e44',
  47: 'fddc0a2ad79670b85d5209fceb7dbb2ff13d15265f183a113edb714e8555bcf8',
  48: 'c180ee93c4c45cd0610a3c52cced59851660baab395444696ce19b43e1fac5ea',
  49: 'ef0deb4f40cfade0404c51a53934a2a07e75a2b2c017da0a410cf7aaa5a97606',
  50: '00608c3c12cab832001cbe023e99ab1a5b958521ef870cd4eed3b3030ab8c157',
  51: 'bb88addbbae07a70b1727e14f69c04b98bf9ab8ea4a965f497fe0d6002238ffd',
  52: 'c73aed3c96e3a6fcfa6fdf7eeb585bcdcf7c78e026fb46e4c10df9dafd01ccd4',
  53: '5ead1f1eaa2b0f1e305e85d77b4a511604d9358b92a7f8ac2bf9122603a7ba42',
  54: 'd0a22c92ddaeeced2a1894376acd7dd46d1a27e7f57481f84c319eb2e43ed10e',
  55: '0351722ed0a837370b4a9013ccca364937e3c2070133a5012c680914e155bdf5',
  56: 'b83b1a91edd7093cea1dd59f648aa5500b225c3b2dca13049353c3c8c35c984b',
  57: '3111ed3ebec96cddae17f2448adbffaf733a8e3d2a6a42de6c9fc9eb2611f1cd',
  58: '8a89ce345374761c31ec20be9593c91fc0e1f8a9fd559d884a5ec8e28ce02ee8',
  59: '5f60060b0e31add6332091f45fc9ba45a7674f960b874ee4238e363faa22a605',
  60: '44972dec9c75b019584f68be609075056dceca76fe6685f15779a52d1955e78f',
  61: 'e6c7164b99ef6b8f00757b3df124ea8ca6ad3a280e592d06c0c07b1f0091ea58',
  62: '0083702b6161fa26c67a6e35e2fe43bf1e3d36a44b14cc472edb63602720d641',
  63: '2458288ffaa2dc5402b800446c5137edcc698d5aa914d77a828b82b6b724a312',
  64: '781cc9c9356a37e88f930bab44164f7b267219372966a43cc834233c052f1a78',
  65: 'feff78083b083c86d319ac01c8fff7fba0ddbb38837b9d6ef7e9ea5089145c16',
  66: '7821d094dae843905a1db518d528d508ac8cf5530a7c17d947152a42db21c50d',
  67: '690635434edd0377fdc2cfb57ca4b23a461bae78bde48177547d06805ba9891f',
  68: '72847095c9417ef29eb299c75ef3b8c4425258b84890a279c892ebb6ebd9748b',
  69: 'aab3d5a107218207527b611676b5ed94ea7bee4b1800061c8db455d6bf8f97a4',
  70: 'efa138a81627e793b100015b793d61b99e39eff01a37a7e277f689d03c208e2f',
  71: '2ce5ac1b32f9750fc8a44faae32bb871777229ccffbff9d2d40e6d793a54fa1b',
  72: '41b7e5c8d00f0c3cc1a9ff0612fb5f28d7847c9cdb22b5d826628118a9714441',
  73: '91e126b62aff6f9943e60cc059fd8838715f458760efc0310a097dac04d91e2f',
  74: 'af0e17e7dcb13960d428a3a4bddd071fb1c18dfac258dbb93e8cf56589c99b38',
  75: '8f99cba82d2155a0863a79ffff2b616a4686e016fdbf522ed3d8229932d4da50',
  76: 'c2076e2b275442d74998e084a9cc72b71c5b8ca2bd65de7a2f1b3483ecf4f880',
  77: '2a7d2708bb80d8a136bd4e04c3abee35cf068731d684517d6228850ee1332e42',
  78: '36b4edbd30fa2530c507967c4f1a2088ef7d5b8906a40f1b11229518ab3b1f99',
  79: '0f12ce1618f7fa196a135a2a206eb6e45f3ce7975a8988ed6f8d1f618035b3ad',
  80: '69c2b25ec1ba68b19b9bf633130fafdffd35bc8c1bcecad6038b5cb41c4520e3',
  81: '09a60f5ba7dbb5520bd6769b24f047a8b2d409e1f3c7ef7118149a88cd86b792',
  82: 'de552e0b2f78b67ad261493f845e594a9325c82949d09575ab347d364a54b524',
  83: '3f49cbe247ca5b5b3460729a194293e2a318166c217d85409e3815cca7dd6f4a',
  84: '2b1f96a4e612de8101c365170ffe03e697c719270dd50532c8d912c178aa7f80',
  85: '256302435bbf3df4399630480ad3ed7c537997da5643d4f31be7d1732951235b',
  86: 'f6e963cb715387e9118f79e72eafff359d227956dc40364bcf9e729795378b32',
  87: '3e0421d84e16f8d4ec46cf95468ce8a136e8aafc9e551c4dcda8ae742d31f4a8',
  88: '8150bf958102dc1e25cd433c45bc67b227a05a6a7c893f23eb55fbf6cc0614a7',
  89: '9c31ebcb749e2849b34171a41e202b09fdde61f4ac888f712d26d1017eedb222',
  90: 'c2f5970933976b61203f834ccbe9038e906212b6f0862262a9f6cbb2d608c8e5',
  91: '5319d7a91772734e42ee8371bd2ffb079d806ed834895fbd2ba8f5cf4a979e3a',
  92: '14199cab677a94cd018c9205b375590f5f185eec47c2cbd34c0fd93e65db8ea4',
  93: 'd27651f3ce29dd1c562a8e645ae32b58814d306ab14451942993d21a807f9a4a',
  94: '5d45394d639f9b9ca07e3839c0404495de01c8832eebb9cae27da687e5924516',
  95: '3d8f1c65bb6d9cd315e1b1f40cd927912e8ad91c40448819cb06cbd80f03aef4',
  96: '764a96d7c1a9759de21da5290209dabddbd350958596b3d2cc9098e1e98d5b91',
  97: '3b497a034003da6f9962728cb0dde02a7e4d308256f29152c66854758f14ba4e',
  98: 'b39d674261dae53cdfa1cdd50ac323910c49c8201e186ee2c1954f5e4f8a3856',
  99: '020f354937828d233a0c223490455a3c2b57eb685d7896b30e0e04600490abc9',
  100: 'fa8fc0a389a22532cc1e68cd861cb121956cd9bbb62e2abd647ab496ea27d7b1',
  101: '1c69088d2ad17725ed6207bbd7b5c8a95ef75d47ae0ef28f872b4dfcdad87cbc',
  102: '340560ce07a609ddc8735ae9f1b0dd24b5d556ffef9818a5cf22c4066a6c6955',
  103: '8f40c6674a9ed5f9f7244d68e5c08ba5c3a0e681a093916de36e65f7bf7156e4',
  104: '58e331b4884a6d9574c4d27e0dc6f203f22e791763b71e2b138f64df584b81c9',
  105: '960f3ee8bc40a70c1314ad6966389ad9ee5661199ce3e9a299a3c8241c7ba94d',
  106: '53dc69b33b361028d09fd1c8700da3f70844e3cf399c93f9b3f333e71f1674bb',
  107: '8ade6c99fa4a1ed80b069a8021835f7bc2013519216fb26d7ced468cd93d8c11',
  108: '8f1dd54cac660cd990cc5957fb539640519f5ae39a2c344d1c30411e11de6437',
  109: 'cf0dd049b97412b010176840cdd159965e4f0188c7ad49acf26703e5660d81a1',
  110: '1ed3a391843edc5423e22a0fa7d054b9d965fc95187e5eee13027a8dff7ab22d',
  111: '3046e49cc0182365392cdfae06f6718a19ab7ecba5178b8db06ff331eba4f299',
  112: 'cc1186af0a7c27ce9b600b5f1298a955375906e9449444561bc3ce0bee05d56e',
  113: 'e4dc13e5d968d92f39d35c37260c0ace1c1939a8a0942fd53347e448602e50f6',
  114: '86327dd8477a5794fb649f7d1f8942968d3b79bc460b18a06488f2d1cbd8338f',
  115: '90bfd30d51404a38c56b621fc469b391b8681cee11af5e0d1d215da9fcc1e953',
  116: '6a646ecfa328bd0da37ad9efe6f7b89c8cd948dd408c745e87437ebf1f864da5',
  117: 'f0e73d09d334350250486de1af1f3a3dc4881db65c89228e275997a1c7c12d3a',
  118: 'c5c3eb1e5c946cf72d1f8b50074ba7e6922bce1ed515f0b01d43e5a2fc313a71',
  119: '7b83931a874181712d6b1df29ce0f39b6655f4e859a0473c42666debf593dce5',
  120: '2d6b79811adaf0e97c6d3797aa430f49031d3b0679e1fdc6a44d3f645a3a0c19',
  121: 'd96321d54ed0fa1e644f35a97381268785b85618c9a357c164dfac8429bb2c09',
  122: '69fca7d61d59f9842c23978761adc923b907fd48fa5fa5b3d9a37537cc742871',
  123: '9d11f84c0d1dcc352c226997006c3ac69b27cdf2cb08ef8ef5dd0a7f98140c7b',
  124: 'c78a36f3d919f9ca472e1a9f93288cb669d742943fb1ba687d4d3ccb51b87627',
  125: '9e08a8666c20e7b41cb7a44b407e1de13946fa06b3bae70711a6a7806379f727',
  126: 'a2f12b88bbf1dcebf1cf0a57a02dbe26b0f09e940399e605514042231498c366',
  127: 'f0e8f2634dccf8cbb135c1c28821e9b8a0a11007d6208dc6f5c59e48f8bc37eb',
  128: 'fd398e0897445a5cb070d8ad6c089b9c32e9fa82bb856df6d9bf620512b1d2da',
  129: '3a9e93fedf88f8b40f2ee1513a401a1c2b718ca1b55d1107003b3c709ae3ef05',
  130: '66629d1980fc6805a7eff27156135d9152727379ccd47ba03c432ea69aa55291',
  131: '392e9d2788178db4807b5a99d10e692ade6db4fda231ab7f77daf3a94028332f',
  132: 'af62afc7388a7d776371404c5048601e1da3f8008d222e2847ebe78499705cbe',
  133: '0d86d7a5ff20749453c04fc330de5f30014f382feaa9df5e2c436e12c2dd1975',
  134: '7f9c9b1aa884f3e0abfd22f3a75e06bb37349c98c39fb2f0d30be78fe88f98f0',
  135: 'f337c27a2f514af9d277072b9fef776c720d2c96adb007ae28ebbdab1d7c1f8f',
  136: '295cf8b5c2189362d76f2d9948de47fab01cdcf7e754ce22b08988bedefab614',
  137: 'f3d8963095f84f8025cc563d3869a25be2f6a2ca479f723ea47245a2a8a87c4a',
  138: '31b8777bf614bfafc36e0794a531fefd9191b5ce427688b4dd10e705f7d4d97a',
  139: '8ab1ee16d5a6afa3aec01f76cbb4e62d9d833739bfc0b7c60334ea5ac3c23a45',
  140: '9d1aa33334ee1181de5f2f1649ba4860239cce4ea328da767e8ef610a389d20c',
  141: 'c5cf82071ed07486ccaeb675e48d098a0a410eba54889672e34409060738d371',
  142: 'e231be33dbfd7a62be57bca00f8d147c2eb6ac272cf42296e3e040dae18bea28',
  143: 'f23fea6c982a2f690cf9ec68f2d13e38c32415453d771b5d051a42bccc0984d3',
  144: '70719b2a90dd8ae002b4031560b16c341f0b5553b4eb1777d21a1d031541d996',
  145: '95103318acc474ed8616174383efeed309f22d8b581228c5de0c8df103c4d10f',
  146: '7519b771efbaf3898837a59e5c8cebb07b8fbfb09a0d3b8f0a1ae205d93859b4',
  147: '24fe29fbcbd201dd096fe228d969870faa09140b57280a0f77a84ac69c68c768',
  148: '623a73c7b676a8c41f19be815820c695a10198b52318a9c5500d71553f1bb7f2',
  149: '099b294245778e5071afb3faadbfeacffad9749111cd1f72c71934a8a9528534',
  150: '1b6c489a1aa380ca75a515c0b29217f1a32c73378d3375a5a114bf8be463fb7c',
  151: '5475bd5581e89a32dc1c5ac72bdda83887cf9b51510eeaad223c906949beb921',
  152: '1ee5892141b65c04a206a36457277967fef9710f8c6a8c1bd8834a6c88cbc1ac',
  153: '50a9b929db7a614f45846eab075c4258b5c41c9e154ca97674bfd8b27ddfc854',
  154: 'e7ebe601bebea2937180aee352e939e14e62220c8004dc3935608747075ba79b',
  155: 'a48aa98f9c379bedbb7342062083991bc3f4e2ae9eee78dc278e1845de258cf3',
  156: 'c322f3b89e341cde3d6cf491318e9917b6b4a5b42737626770743cd0ccd061a4',
  157: 'bc5b3cdc53a51e6298af499df53a2bd8468ec1ce06e72a0eb759e1d287ea2b04',
  158: 'dede90777873ae682818fcfc315ea1314d6d13fd00c9a6742a777477183950e1',
  159: '60fb32d7acecd56ddd0f9f47a895d2ebdfe943d061b44a6015e87350e9ad8f02',
  160: '3516eca4aefb75215d1127df50fdf0873fcba7f44ffc3e05eaca4659a985069c',
  161: '14236550cf4da8065b563eafd1f1be9ea2c81c10fcbcc453075ab0a89a6a7dfc',
  162: '2ecebfbfa4d09389670ec1d74df4c3507a0cd0c2cddf6b84292c3a785f1e8c00',
  163: '0d65f7fe5572c4d276958c37eceb26532e9dffc3acba392e22732d7ec5a98fc9',
  164: 'a6accc2e16140fc7b06bebaa5ebcae84bf32807742b7234e88c17f7db93ef3cd',
  165: 'd7d43b72b685c37a754995848336553075f46509796a095cd3aefe9ced771f14',
  166: 'df20e01f7bf82fdc81a6b3b5566a9ccd15140e89c412797fcaac14636f1f8df5',
  167: '4c5a5edaf7e8aea11693afb351588566299d4b61cd56a2cb96c2f0837cc93691',
  168: 'a32145aa1aa650513e1994c202d786bab47e15236b9e84ec1c33f8ca926a16f4',
  169: '984be706d709c7653e03e3622b6c6382e23dfe4125a96e203954baecece48044',
  170: '3ffe5158b3e7d99c35c41835a75c4533738bee26a70b0c1209634b06b2b2b81c',
  171: '4859da6c58d08dc70166259f1e5ff9e21cca49aee9150e21b0e38d91abcc5488',
  172: '08aa3a3b49e39ac9a5dd38a99e86b54af5bcd362067d6259212396159e1883a0',
  173: 'e97a01d7fbe5d17a68b9e946b85d9f5e9919653bd0e74b359122493da738faaa',
  174: '1a9ff04e8ef7e0142ce48e0329cfb51b2c684e03900cbbf941ed5e7465919668',
  175: '78fe0d4b0e9aa274d87e6281d9b58e4b6be7cae8553edf39aa955433a33048b6',
  176: '5ddb5041d79fa9116bc37c8735c9d75f56f71809c89a3338e01cace6805f7e58',
  177: '207ab1e52d8f3236c2f70cc935e6c4f449d4c6504d61062a7b5643902fdf8a01',
  178: 'b871ff5e9046c53a985974bf07b4bead74db9918f5cee52a8c8b46fe4ac99d4d',
  179: 'bb45a9e592d14232aff871f95c2cfa0d024b40d652cfea251c4c1d9d09b52561',
  180: '7fc375a31b5162c779e933e3abcc5f6195c75a3106fa4c2a45512a5e6eec0521',
  181: '76984bf1123d47fa9ee33a49d57fe15b465f5b19466e80185e2592d17b2644d7',
  182: '7e0562220c74e68681f468a365c8834c140acb47e0d470bae8d6c6c490a42744',
  183: '4bba80e35564ab35b84b3257917cf9dafba603f3a60b5679391af0f5d4e37e26',
  184: 'db6d094cabb0f08cb61a3c38bc36a5b3fb59436c9f5908d7f750df6c73ffe042',
  185: '680955b8bf12f4a55bbc36f438b0c98a496ade292164f7ee6de3420dd6bba335',
  186: 'ff4d5c196499f9500bdc540d0e1b12fc9c74012b7da3ac648aef6e1ccabf32a3',
  187: '73c27e6538ca98b869aa9f2702da2c18031fe008d4fa9a4f43b515d328101fc9',
  188: 'ab5257abfdfd63be67ed8152d0114644df001bd715d7630815590a45cd37ee58',
  189: '174c6e647268df10b2ca413f48b2774b9e2c7798331a9e1e3e1f3640ffe38d1e',
  190: '9539a9594b1f62aa7a47b08aa073eea6f141d6b9703a5b7c177d1d26655631eb',
  191: 'ad31ba31327b78db2828205b6b8d4b6c0737ba27d981e705deb8259609f9a5ab',
  192: '0dc8db62da08ad1f5260ea475375b21b62aef6b3a25da9ae35128da727ce3358',
  193: 'ab866ee7b2cac13c4b71777b5f5025f021fe05a6c2d79b9978fc521fbee8cfa9',
  194: '6194071382d90b5abf1fe01251d2680d1eaefb7d2eecb9989537ba4db551a322',
  195: 'cdbe370d700ec7cc985927e861fc997736834d7f6a3dc18247b77660d3409aa2',
  196: '08bd398305a211af40aeae848517c2d7245919dfdbf6f44572a571c91ff8e707',
  197: '3180584701a06369f9983489d59d176b27a114643812c7dc2bff0349560317da',
  198: 'f69f8663a62706e5ef2e674c67a29ce81f43158f4288f0ba4677403ebc442b5d',
  199: '828756f1636cdcb14756b6c09028db8052f7812f7b655bb658e4def1adff9d42',
  200: 'd8b7f81760323c7d91a4305bfbb8b2b302394fc50d0916be63a2f25c79042710',
  201: '0d8b36218d9f51114c5a75ec1053dd4a8456e987532befd2b4b26a66bcf2e9b0',
  202: 'd6993f485dc0a8b12b33ed095d5b7706863c7c7cb1b0f3662bc69cd4c6db156b',
  203: '5136dab1822ef66d0db372318f7e0b18ee8c30f3680db56d25d34f6a4f75089d',
  204: '4270c6d21ecdb76f0c9b4ecd8520c2c9c777e160abfe002756fe74c7a28107d2',
  205: 'f077eef5b95df61f15e3f5429891a661898a80a3803b7dc529d4d313345073ed',
  206: 'a8782e7f22cd871062a4daab5712e9c4d9203d33c594cb6e6eb16ba406d4eee6',
  207: 'ef9c2a76c8b354c596e6b97badca97291a7ff489d65a5126304e755f2bdfa37c',
  208: '44561049f42e434ab2ea933658783addeb2a454a9c1f729ed4f0e2c6da1a57bf',
  209: 'ffc09d561f2e8f371c1de4da9cb999ad5736c523d6b7386b4547c94c1ba380a8',
  210: 'c7952914d5405142d3fff0a0596274fea1ac991a702c9fb4d9727b97523ab556',
  211: '8dc044cda643527cd218b01c7b34ec443b70f0f61112e56f95b550e6a47129cb',
  212: 'b11ae20f3ae7b8eb40b0b750ba61a25165e3906e9a6350f6cb64f76730bb2d46',
  213: '6b1b2710abce3bf972cc15beeb19b09bdcc8cd8eb9f499038a46ebdb481dec9b',
  214: '7096a8edfd601b841575f6691d1dd93707521fb87331d469c352778da33bf1c6',
  215: '4aa6c3ec76a41113219a0d5bab772cd42fca7c34527ad952ef8ed46559cfde5d',
  216: '88858f52ae24bf9c438bb20e6299fd7e9657f907a02b0575b10b42b29e01addd',
  217: '70ed30adba18260ddd672dd3d68bd83757af128b6c281b0deb30d2276bad8400',
  218: '1dd2ac3d3a8dae91a9af02e36843e8a7eaea0c56aabd9823a5c8624a40ff8c01',
  219: '5c91cb20829b9422843b9664cb389711d6780c67b23865c4ff9cfe8834b8e117',
  220: 'f94b0de74bbdca8a2aa0cbb83210893c0fc60710afc4ea14feb8ccc955fba4ed',
  221: '4546f796d3d5e50dee6bd9ec9cee60a3e43a0288669e1e875d25a03ee4d0e4d4',
  222: '47bc7c23b3aabb8b2510cd24b24b44f8d5dca24ae1676d16692109db5de47fe7',
  223: 'a81f84447c1b696d49da9cb23b74f7aa2c6b46bb6e55cf52434fe432b2872299',
  224: '14d662e447431da7e21dc01eb10623ea9b18c32345e884e78c381927487afa11',
  225: 'f2d9ee72458ff7266161698225e321d3f0bedc25c0b3010bcd379939085a5cd6',
  226: 'ccab440854b8a8c61b264ababb6cbf9f813a1d457427b28ec75433b86a569c37',
  227: 'd25a8dd7568f0528e6636d0aa314d8487c0644b9dcafa54ff1c0341872ffcbad',
  228: '36921f0d9668ae56cf8421e0846ca1a21616903f11a10d673f472abb5385f1dd',
  229: '20196aea29c892d2d238f1bbfb8165dfab14b61644bf12da32e57733210ad074',
  230: '1fed960ab6b949c65363bace62ee15a0b46e97297b5002e5fc78a58dda37af86',
  231: 'c8a1ca4c406abf027f2420fbc1fb520a2b8d767b209c407d8909844851aae6c5',
  232: 'ac22119b03e0217339cae3c660748b179d5423fa7370c8f116f32fc18e4d33ea',
  233: '86283e1a6b7c7b8785fdea6f0f2fc6b2ee66d0c106eb37bc3d45bb94f630a379',
  234: 'c6cc533fe03e37a27824e1c09c3398eadf768ecaa87a428aee660ca7f2dec6ff',
  235: 'aef4d59f001011e62a92c665f9942fc6895211b063942d31591e2dca594df234',
  236: '57aefb8a3755fa41f175e1e06eadb45cdc6cff93d3f1085dfe80ac9e4b72dfd6',
  237: '3bb549459e21869d10cbd3e07b3e84bd18751cb49740327c2b634c198b868b1b',
  238: '2dc416067a1b2eb0aad8e5177b0bcc3288d7d754eb15823aa2fd9a7c43f6e66a',
  239: '0d9d3f534772e01bfb74b2fa74d9b80fe6ed6c968a855cf5ca950b106971c388',
  240: '8cf207f5ec522c3e3b46ab8fab8c6ba13bc45f3ae55634f5791adaf3d9ff3b8d',
  241: '6e89c4b853b8e319e02130a207f05ed5b1b240a24b454b007e06eeab00994272',
  242: '7d94dc85a72f845e967f896cf6838ddd4e2ce638106fdf76618457dbd3c23acc',
  243: '75a6fcbbe7027ef7a73ac37f4eeb91b91584bace4ca57684706d9a7a015a6550',
  244: 'b7f0f2890a11bb88875113fb4e9fa929add5a0c889d169194bd2574181e089fc',
  245: '3c4f0e8c1206cb59a55123caa962265f49ddcea9f0897630f9b293d7adecf6a0',
  246: '0e11122fc31b3f6d1ee210b749908c7d72cef4d3b3f46b1ef63101a88f19cd58',
  247: '988dd45dcc89803ec17867e8b6fd6ba7730d7606f582febeb477da2cbfe9e415',
  248: 'b687e924b31cb94a976831d707d43e2faf1d4aad952645473eeffcfd8f61a4f1',
  249: 'cba482d38e7b97c3df942751ba977fdcc395437375d546a49be00984d0fbbe12',
  250: 'ba0d81c0643096c72f635b10ad67b55a81a4700972690606eb6ad7e188ff590e',
  251: 'adb61f2bf70908793d36faa84456395e5b8b6ee95caed8e93429597f78d11b3f',
  252: 'b10af165b625fe98e2ad87fb23cb69dfc28dec09e300ba270a8892b1b504292d',
  253: '9fdac73a5131ca1aa01792243c332e4b3eac844f9f1768af62744b42d9f13d65',
  254: '2618337f886dfc4875effa15c3ad1ccf426ecba01518e6eb86ed5a0bf1aaaf3b',
  255: '38a2df1e0abb55443dbc70d57a0bd4b6eba6692d762e69410fd322d1bfddcfc9',
  256: 'e4715897fda8068ebc5a9d2e53932a686730d8e4fc2da607bf9cd8cf07996969',
  257: '66cc3bee43955f8c65a822d8f68ada25313e9c143a66dc93e238eada680075f8',
  258: 'cf6e7cabc1d1937a8f86c9211f6e5aa27f439c0380b43f94206d37d803c8613b',
  259: 'bbd0dab6a9163045a5c22451b425d5cd1aa614502c437d8090a72bd5d8816321',
  260: 'f5207dbedae951e85e43b755c05bb9ed6a34c61d5e2a35898eddef1813131e0a',
  261: 'c6913ae7cd231385b15992f901476a2ba69f093f495a25d81ef311f0b01a2d7e',
  262: 'a5362f98d0e3c6a4189e48704b001ed1b6cd865ca2f7b0993e68934f9ffa9778',
  263: '8a185f8a35ecbe3356f098af1d874a48bbdb643ee86d3a256ff29be7a6cd8afb',
  264: 'c090ff22af2c9f56d2ac1afbb4a4a29f58d8b69482fbaefb1d3f7eb2b3237dac',
  265: 'f473499693d69effbbbc4524bca71bcef435086d899c2843ed00b6df2c571385',
  266: 'ccae8a2300fc8c8e528e58dc6f16efa63f66904617feae21de3f55f546dd0aa4',
  267: 'e48f5ed7afb3e7cd2d17729c8e00931a6ded294a718742658f4d02f8f29c9738',
  268: '1f22add6824156021c7aaf9d4279583a758950694b63e44ad1e5f0815b996d66',
  269: '6a6344b577935dbbd6a2e43719ceb0717f6e40fd221cd9717477c56565e712c7',
  270: 'fd5e6f8c60ff8ad90592f5847c0f8abe48898ddd08ac9abb4c6df0ee404d8805',
  271: 'a3ba8275aaa8a8cb8d337439e493d9bd9332e6768e9609da54c86eca8757c6df',
  272: '10db10e4d4a65cd9758b97b6ac23dff56aeedb9767757a8ac425557667f74821',
  273: '24fa472ce6b22badace0fcf6f9abb7125ee88796160e64966a7f26b87daf316e',
  274: 'a5bdac6263efaa8cd10fd6ac90347151a8a018c6103f3c054576dcc6569bdc75',
};

const MIN_CONVERGENCE_SAMPLE_POINTS = 10;
const manifestVersions = Object.keys(SHIPPED_MIGRATION_SQL_SHA256)
  .map(Number)
  .sort((a, b) => a - b);
const manifestHead = manifestVersions[manifestVersions.length - 1] ?? 0;
const sqlSha256 = ({ sql }: { readonly sql: string }): string =>
  createHash('sha256').update(sql).digest('hex');

describe('migration registry', () => {
  it('registers every version exactly once', () => {
    const duplicates = versions.filter((version, index) => versions.indexOf(version) !== index);
    expect(duplicates).toEqual([]);
  });

  it('registers a contiguous range starting at 1', () => {
    const sorted = [...versions].sort((a, b) => a - b);
    expect(sorted).toEqual(sorted.map((_, index) => index + 1));
  });

  it('is declared in ascending order', () => {
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
  });

  it('registers every migration file at the version in its filename', () => {
    expect([...versions].sort((a, b) => a - b)).toEqual(fileVersions());
  });

  it('carries distinct sql per version', () => {
    const statements = migrations.map((migration) => migration.sql);
    expect(new Set(statements).size).toBe(statements.length);
  });

  it('keeps every manifest version byte-identical to its shipped sql', () => {
    for (const version of manifestVersions) {
      const migration = migrations.find((candidate) => candidate.version === version);
      expect(
        migration,
        `manifest pins version ${version} but the registry no longer has it`,
      ).toBeDefined();
      expect(
        sqlSha256({ sql: migration?.sql ?? '' }),
        `shipped migration ${version} changed; migration bodies are immutable after release, add a new migration instead`,
      ).toBe(SHIPPED_MIGRATION_SQL_SHA256[version]);
    }
  });

  it('pins every registered migration, new ones only above the manifest head', () => {
    const unpinned = migrations.filter(
      (migration) => SHIPPED_MIGRATION_SQL_SHA256[migration.version] === undefined,
    );
    for (const migration of unpinned) {
      expect(
        migration.version,
        `migration ${migration.version} is missing from SHIPPED_MIGRATION_SQL_SHA256 and sits at or below the manifest head ${manifestHead}; a shipped version may not be renumbered or reinserted`,
      ).toBeGreaterThan(manifestHead);
    }
    const lines = unpinned
      .map((migration) => `  ${migration.version}: '${sqlSha256({ sql: migration.sql })}',`)
      .join('\n');
    expect(
      unpinned.length,
      `new migration(s) not yet pinned; paste into SHIPPED_MIGRATION_SQL_SHA256:\n${lines}`,
    ).toBe(0);
  });
});

const REBUILDS_TABLES = /PRAGMA\s+foreign_keys\s*=\s*OFF/i;
const SEEDS_OLDER_SCHEMA = /throughVersion:|migrations\.filter\(/;

const REBUILDS_WITHOUT_DATA_TEST: ReadonlySet<number> = new Set([
  31, 37, 45, 64, 65, 67, 68, 71, 73, 85, 96, 126, 128,
]);

const dataTestSource = ({ version }: { readonly version: number }): string | undefined => {
  const prefix = `m${String(version).padStart(3, '0')}-`;
  const name = readdirSync(join(import.meta.dirname)).find(
    (file) =>
      file.startsWith(prefix) && file.endsWith('.test.ts') && !file.endsWith('.perf.test.ts'),
  );
  return name === undefined ? undefined : readFileSync(join(import.meta.dirname, name), 'utf8');
};

const rebuildVersions = migrations
  .filter((migration) => REBUILDS_TABLES.test(migration.sql))
  .map((migration) => migration.version);

describe('table rebuild data tests', () => {
  it('requires a data test for every rebuild not on the legacy list', () => {
    for (const version of rebuildVersions.filter(
      (candidate) => !REBUILDS_WITHOUT_DATA_TEST.has(candidate),
    )) {
      const source = dataTestSource({ version });
      expect(
        source,
        `migration ${version} rebuilds tables with foreign_keys = OFF and has no mNNN-*.test.ts that seeds rows and checks they survive`,
      ).toBeDefined();
      expect(
        SEEDS_OLDER_SCHEMA.test(source ?? ''),
        `the test for migration ${version} must seed rows at the schema before it (makeMigratedTestDatabase with throughVersion, or migrations.filter)`,
      ).toBe(true);
    }
  });

  it('keeps the legacy list to rebuilds that still lack a data test', () => {
    for (const version of REBUILDS_WITHOUT_DATA_TEST) {
      expect(
        rebuildVersions,
        `migration ${version} on the legacy list does not rebuild tables with foreign_keys = OFF`,
      ).toContain(version);
      expect(
        dataTestSource({ version }),
        `migration ${version} now has a data test: remove it from REBUILDS_WITHOUT_DATA_TEST`,
      ).toBeUndefined();
    }
  });
});

const CHECK_LIST = /(\w+)\s+IN\s*\(([^)]*)\)/gi;

const QUOTED_VALUE = /'([^']*)'/g;

const TABLE_NAME = /^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?(\w+)/i;

type CheckListsParams = {
  readonly db: Database;
};

type CheckLists = {
  readonly columns: ReadonlySet<string>;
  readonly lists: ReadonlyMap<string, ReadonlySet<string>>;
};

const checkListsOf = async ({ db }: CheckListsParams): Promise<CheckLists> => {
  const rows = await db.select<{ readonly sql: string | null }>(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%'",
  );
  const lists = new Map<string, Set<string>>();
  const columns = new Set(
    (
      await db.select<{ readonly key: string }>(
        `SELECT m.name || '.' || p.name AS key
         FROM sqlite_master m, pragma_table_info(m.name) p
         WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%'`,
      )
    ).map((row) => row.key),
  );
  for (const row of rows) {
    const sql = row.sql ?? '';
    const table = TABLE_NAME.exec(sql)?.[1];
    if (table === undefined) {
      continue;
    }
    for (const match of sql.matchAll(CHECK_LIST)) {
      const key = `${table}.${match[1] ?? ''}`;
      const values = lists.get(key) ?? new Set<string>();
      for (const value of (match[2] ?? '').matchAll(QUOTED_VALUE)) {
        values.add(value[1] ?? '');
      }
      lists.set(key, values);
    }
  }
  return { columns, lists };
};

type LostCheckValuesParams = {
  readonly before: CheckLists;
  readonly after: CheckLists;
};

const lostCheckValues = ({ before, after }: LostCheckValuesParams): ReadonlyArray<string> => {
  const lost: string[] = [];
  for (const [key, values] of before.lists) {
    if (!after.columns.has(key)) {
      continue;
    }
    const kept = after.lists.get(key);
    if (kept === undefined) {
      lost.push(`${key}:*`);
      continue;
    }
    for (const value of values) {
      if (!kept.has(value)) {
        lost.push(`${key}:${value}`);
      }
    }
  }
  return lost.sort();
};

const REBUILDS_THAT_NARROW_A_CHECK: Readonly<Record<number, ReadonlyArray<string>>> = {
  31: [
    'budget_alerts.kind:task-exceeded',
    'budget_alerts.kind:task-threshold',
    'permission_rules.scope:task',
  ],
  123: ['diff_comments.status:deleted'],
  126: ['provider_runs.provider:*', 'session_external_tasks.provider:*'],
  131: ['integration_credentials.provider:*'],
  253: ['chats.provider:*'],
};

describe('table rebuild CHECK lists', () => {
  it('reads the lists a rebuild must carry from a table definition', async () => {
    const db = makeTestDatabase();
    await db.exec(
      "CREATE TABLE kinds (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('a', 'b')), state TEXT CHECK (state IN ('x')))",
    );
    const lists = await checkListsOf({ db });
    expect([...(lists.lists.get('kinds.kind') ?? [])]).toEqual(['a', 'b']);
    expect([...(lists.lists.get('kinds.state') ?? [])]).toEqual(['x']);
  });

  it('names a value a rebuild drops from a list', () => {
    const before: CheckLists = {
      columns: new Set(['events.kind']),
      lists: new Map([['events.kind', new Set(['a', 'b', 'c'])]]),
    };
    const narrowed: CheckLists = {
      columns: new Set(['events.kind']),
      lists: new Map([['events.kind', new Set(['a', 'c'])]]),
    };
    const unchecked: CheckLists = { columns: new Set(['events.kind']), lists: new Map() };
    const dropped: CheckLists = { columns: new Set(), lists: new Map() };
    expect(lostCheckValues({ before, after: narrowed })).toEqual(['events.kind:b']);
    expect(lostCheckValues({ before, after: unchecked })).toEqual(['events.kind:*']);
    expect(lostCheckValues({ before, after: dropped })).toEqual([]);
    expect(lostCheckValues({ before, after: before })).toEqual([]);
  });

  it('keeps every value of every CHECK list across each rebuild unless listed', async () => {
    const db = makeTestDatabase();
    const losses: Record<number, ReadonlyArray<string>> = {};
    for (const version of rebuildVersions) {
      const at = migrations.findIndex((migration) => migration.version === version);
      await migrate(db, migrations.slice(0, at));
      const before = await checkListsOf({ db });
      await migrate(db, migrations.slice(0, at + 1));
      const lost = lostCheckValues({ before, after: await checkListsOf({ db }) });
      if (lost.length > 0) {
        losses[version] = lost;
      }
    }
    expect(losses).toEqual(REBUILDS_THAT_NARROW_A_CHECK);
  }, 120_000);
});

describe('migration convergence', () => {
  it('applies every version once on a fresh database', async () => {
    const db = makeTestDatabase();
    const result = await migrate(db);
    expect(result.applied).toEqual([...versions].sort((a, b) => a - b));
    expect(result.skipped).toEqual([]);
  });

  it('applies nothing on a database already at the latest version', async () => {
    const db = makeTestDatabase();
    await migrate(db);
    const result = await migrate(db);
    expect(result.applied).toEqual([]);
  });

  it('samples the oldest and the newest intermediate version', () => {
    const counts = sampleIntermediateCounts({
      total: migrations.length,
      sampleSize: SAMPLED_INTERMEDIATE_VERSIONS,
    });
    expect(counts.at(0)).toBe(1);
    expect(counts.at(-1)).toBe(migrations.length - 1);
    expect(counts.length).toBeLessThanOrEqual(SAMPLED_INTERMEDIATE_VERSIONS + 1);
  });

  it('reaches the fresh-install schema from sampled intermediate versions', async () => {
    const fresh = makeTestDatabase();
    await migrate(fresh);
    const target = await schemaOf(fresh);

    const counts = sampleIntermediateCounts({
      total: migrations.length,
      sampleSize: SAMPLED_INTERMEDIATE_VERSIONS,
    });
    for (const count of counts) {
      const upgraded = makeTestDatabase();
      await migrate(upgraded, migrations.slice(0, count));
      const result = await migrate(upgraded);
      expect(result.applied).toEqual(versions.slice(count));
      expect(await schemaOf(upgraded)).toEqual(target);
    }
  }, 90_000);

  it('samples at least the floor of intermediate versions, strictly increasing', () => {
    const counts = sampleIntermediateCounts({
      total: migrations.length,
      sampleSize: SAMPLED_INTERMEDIATE_VERSIONS,
    });
    const isStrictlyIncreasing = counts.every(
      (count, index) => index === 0 || count > (counts[index - 1] ?? 0),
    );
    expect(counts.length).toBeGreaterThanOrEqual(MIN_CONVERGENCE_SAMPLE_POINTS);
    expect(isStrictlyIncreasing).toBe(true);
    expect(counts).toContain(1);
    expect(counts).toContain(migrations.length - 1);
  });
});
