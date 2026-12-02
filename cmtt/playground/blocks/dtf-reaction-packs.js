(() => {
  const animatedReactions = new Set([
    '97e43d16-34ac-5dc0-87a9-5ed71c98c528',
    'e9eb0f0e-5faf-5ce1-8345-466d740f711c',
    '131196e5-28c2-5fee-a8d5-1c417873b56f',
    'f92b00e2-37b5-5102-a3ac-02c0ce846742',
    '26f15078-2ced-5d26-bdf5-536b28266d44',
    '00e70095-97c0-520d-b126-bebd7a14c14e',
    '8c9a90cd-e2ed-5cb5-a11c-7836039899a6',
    '549ac039-68ce-5af3-8f0a-c46b8bb1bfec',
    '2696ca3f-72cf-5b23-b380-d5b3be1bc541',
    '3cd59a83-182b-507d-8414-0a81ea8e5151',
    '9cd08606-e876-56ab-b188-219eff463eaa',
    'ac84463e-02e4-5ead-91c7-7c65a30a65d6',
    'ae52578b-6771-5a20-bf00-50a935505537',
    '684b8e62-cf41-54c6-8436-7f00c2f37f28',
    '671bfd0f-ee92-516a-b52f-0acea7a04645',
    '980336d7-76c5-5023-af66-20a737dffc5d',
    '76170e70-8110-5f1c-aa90-736525384593',
    'd341555e-daab-55fc-8aef-3b3faa10f64d',
    '008a7831-0ed0-5f56-9c23-f19947694efd',
    '2e71ef83-dcfe-5cbb-90e8-f18ae8719f0b',
    'bb1dc4d0-0f03-559b-9aaa-bc1e2a89127e',
    '1645dc11-b9de-5c2a-ab3e-bfedb5e56f70',
    'ad678093-d718-533c-ac6b-eee972a2146b',
    'd2880ece-61aa-55fc-b130-ad124f0d9823',
    '8c8f7fea-9022-5367-bbb9-c1a916a5adc3',
    'b3446d43-5fb3-5f1a-99d4-9f9058bb3058',
    '5e1d4bd0-bef0-5a0a-af96-2c14bc8e7b1e',
    'd9a3b8e4-53a2-5438-a18b-dc9c6deb19ac',
    'b914b639-a8dc-5d61-a948-079c65b2d73e',
    '57700d84-b04f-585e-a770-f7ca1fe4cd88',
    'b59456c8-c76c-5546-86ce-4bff37f456f2',
    'a4205a8a-3049-5731-acc1-aa8a674b9729',
    'db784f5f-1fb7-51c3-bd5a-63f1b93ac585',
    '21d62221-a725-53a1-a591-29668823684f',
    '83abe983-5bd0-51d9-a886-120f63a7811b',
    'ec574073-8030-573e-9222-d83117aef169',
    '273f95cc-55e7-56d9-9d2b-c8fe3a4b6827',
    '4a6caab7-8f8f-5a56-a3ac-6b152c3bb4d2',
  ]);
  const cdn = (id) => {
    const format = animatedReactions.has(id) ? 'raw' : 'png';
    return `https://leonardo.osnova.io/${id}/-/scale_crop/72x72/-/format/${format}/`;
  };
  const items = [
    ['Сердце', '5c63be49-162a-5e4e-adca-9b9c3f76314c', 'лайк нравится любовь'],
    ['Смех', 'dadb09c8-117a-5438-8e3e-80823ce36735', 'ха-ха смешно'],
    ['Круто', '7f766c9a-3720-5eaf-9a1a-3d0038876af7', 'очки'],
    ['Без слов', '88faa3a8-281d-5f0d-8e9f-bd23d541d33b'],
    ['Огонь', 'b9e9a5d6-cfbc-5d11-9b31-edad6bb6fbf0', 'пламя'],
    ['Пикачу', '2d62d1ab-8ec6-5f17-81f8-6f6f3312d283'],
    ['Глаза', '36cfdc28-ced9-5e6f-8195-e75975bc9f31', 'смотрю'],
    ['Слеза', '3f5c49f9-22bc-521d-915a-a292f6210c67', 'грустно плачу'],
    ['Клоун', '8c9a90cd-e2ed-5cb5-a11c-7836039899a6'],
    ['Кот', '549ac039-68ce-5af3-8f0a-c46b8bb1bfec', 'кошка'],
    ['Злость', '0f3a998f-1441-5f0f-8a5b-549bbf170c65', 'гнев'],
  ].map(([label, id, keywords]) => ({ label, id, src: cdn(id), keywords: keywords ? [keywords] : [] }));

  const packSamples = [
    ['emoji', 'Эмоджи', '97e43d16-34ac-5dc0-87a9-5ed71c98c528 2696ca3f-72cf-5b23-b380-d5b3be1bc541 3cd59a83-182b-507d-8414-0a81ea8e5151 9cd08606-e876-56ab-b188-219eff463eaa ac84463e-02e4-5ead-91c7-7c65a30a65d6 ae52578b-6771-5a20-bf00-50a935505537 684b8e62-cf41-54c6-8436-7f00c2f37f28 671bfd0f-ee92-516a-b52f-0acea7a04645 980336d7-76c5-5023-af66-20a737dffc5d 76170e70-8110-5f1c-aa90-736525384593'],
    ['cats', 'Коты', 'e9eb0f0e-5faf-5ce1-8345-466d740f711c d341555e-daab-55fc-8aef-3b3faa10f64d 008a7831-0ed0-5f56-9c23-f19947694efd 2e71ef83-dcfe-5cbb-90e8-f18ae8719f0b 549ac039-68ce-5af3-8f0a-c46b8bb1bfec'],
    ['movies', 'Фильмы', '131196e5-28c2-5fee-a8d5-1c417873b56f bb1dc4d0-0f03-559b-9aaa-bc1e2a89127e 1645dc11-b9de-5c2a-ab3e-bfedb5e56f70 ba93fedc-c5b7-5cf6-82c4-7cdb0fa6a6a2 ad678093-d718-533c-ac6b-eee972a2146b'],
    ['memes', 'Мемы', 'ec72865d-ec4e-5299-b763-628cfd2539af d2880ece-61aa-55fc-b130-ad124f0d9823 8c8f7fea-9022-5367-bbb9-c1a916a5adc3 b3446d43-5fb3-5f1a-99d4-9f9058bb3058 5e1d4bd0-bef0-5a0a-af96-2c14bc8e7b1e'],
    ['rewards', 'Награды', 'f92b00e2-37b5-5102-a3ac-02c0ce846742 d9a3b8e4-53a2-5438-a18b-dc9c6deb19ac b914b639-a8dc-5d61-a948-079c65b2d73e 57700d84-b04f-585e-a770-f7ca1fe4cd88 b59456c8-c76c-5546-86ce-4bff37f456f2'],
    ['games', 'Игры', '26f15078-2ced-5d26-bdf5-536b28266d44 83abe983-5bd0-51d9-a886-120f63a7811b ec574073-8030-573e-9222-d83117aef169 273f95cc-55e7-56d9-9d2b-c8fe3a4b6827 4a6caab7-8f8f-5a56-a3ac-6b152c3bb4d2'],
    ['business', 'Бизнес', '00e70095-97c0-520d-b126-bebd7a14c14e a4205a8a-3049-5731-acc1-aa8a674b9729 db784f5f-1fb7-51c3-bd5a-63f1b93ac585 0d857be0-89c8-5be7-a249-362169b87b17 21d62221-a725-53a1-a591-29668823684f'],
  ];
  const recentIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  recentIcon.setAttribute('viewBox', '0 0 24 24');
  recentIcon.setAttribute('fill', 'currentColor');
  recentIcon.innerHTML = '<path fill-rule="evenodd" clip-rule="evenodd" d="M12 3.998a8.002 8.002 0 1 0 0 16.004 8.002 8.002 0 0 0 0-16.005ZM2.002 12c0-5.521 4.477-9.998 9.998-9.998S21.997 6.479 21.997 12 17.521 21.997 12 21.997 2.002 17.521 2.002 12M12 6.003c.55 0 .998.447.998.997v4.297l2.837 1.014a.998.998 0 0 1-.67 1.879l-3.5-1.25a1 1 0 0 1-.662-.94V7c0-.55.446-.997.997-.997"/>';

  window.dtfReactionPacks = [
    { id: 'popular', label: 'Последние', tabLabel: 'Недавние', icon: recentIcon, items: items.slice(0, 10) },
    { id: 'base', label: 'Основные', src: items[3].src, items: [0, 4, 2, 1, 5, 7, 3, 10, 6].map((index) => items[index]) },
    ...packSamples.map(([id, label, sample]) => {
      const assets = sample.split(' ');
      return {
        id,
        label,
        src: cdn(assets[0]),
        locked: true,
        badge: true,
        items: assets.map((asset, index) => ({ id: asset, label: `${label} №${index + 1}`, src: cdn(asset) })),
      };
    }),
  ];
})();
