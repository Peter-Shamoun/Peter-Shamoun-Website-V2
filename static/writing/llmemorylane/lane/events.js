// Kept as data in a classic script so the exhibition also opens from disk.
const events = [
  {
    "id": "mcculloch-pitts",
    "date": "1943-12",
    "title": "The artificial neuron",
    "line": "A nerve cell fires or it doesn’t. Warren McCulloch and Walter Pitts showed how to do logic with those two states.",
    "story": "Draw two wires into a cell. If it takes a signal on both wires to make the cell fire, you’ve drawn an AND gate. Let either wire do the job and you’ve got OR.\nMcCulloch and Pitts could follow a signal through a whole network of these switches, one step at a time. The network couldn’t learn yet. Whoever drew the diagram chose the wiring.",
    "sources": [
      {
        "label": "McCulloch and Pitts · A Logical Calculus of the Ideas Immanent in Nervous Activity",
        "url": "https://www.cs.cmu.edu/~cdm/resources/McCullochPitts1943.pdf"
      }
    ],
    "caption": "A neuron and its binary output",
    "alt": "An ink drawing of a branching nerve cell. Its axon leads to a single pulse marked 1 and 0."
  },
  {
    "id": "turing-test",
    "date": "1950-10",
    "title": "Turing’s child machine",
    "line": "Alan Turing thought a computer might learn the way a child does. Sending it to school posed a problem.",
    "story": "In the imitation game, a questioner tries to tell two hidden players apart by their written replies. Could a machine pass for a person?\nTowards the end of the same paper, Turing wondered whether it might be easier to program a child’s mind and then give it an education. He had one objection to an ordinary school. The other children would make fun of the machine.",
    "sources": [
      {
        "label": "Alan Turing · Computing Machinery and Intelligence",
        "url": "https://courses.cs.umbc.edu/471/papers/turing.pdf"
      }
    ],
    "photo": {
      "file": "lane/media/turing-test.webp",
      "title": "Alan Turing, studio portrait by Elliott & Fry, 29 March 1951",
      "author": "Elliott & Fry",
      "licence": "Public domain",
      "rights": "https://commons.wikimedia.org/wiki/Template:PD-UK-unknown",
      "url": "https://commons.wikimedia.org/wiki/File:Alan_Turing_(1951).jpg",
      "note": "Portrait detail with an illustrated tape."
    },
    "caption": "Alan Turing, 1951",
    "alt": "A black-and-white portrait of Alan Turing in a tweed jacket, against a pattern of punched tape."
  },
  {
    "id": "perceptron",
    "date": "1958-07",
    "title": "The perceptron",
    "line": "After 50 tries, Frank Rosenblatt’s program could tell whether a mark was on the left or right of a card.",
    "story": "The machine that learnt this trick was an IBM 704. It took up a room. Rosenblatt, a psychologist at Cornell, used it to simulate his perceptron. Each time the program made a mistake, it adjusted how much each input counted towards the answer. Those numbers are called weights.\nThe camera in the photograph came later. It belongs to Cornell’s Mark I Perceptron, now in the Smithsonian.",
    "sources": [
      {
        "label": "Frank Rosenblatt · The Perceptron",
        "url": "https://web.stanford.edu/class/psych209a/ReadingsByDate/01_30/Rosenblatt58Perceptron.pdf"
      },
      {
        "label": "Cornell Chronicle · The 1958 demonstration",
        "url": "https://news.cornell.edu/stories/2019/09/professors-perceptron-paved-way-ai-60-years-too-soon"
      }
    ],
    "photo": {
      "file": "lane/media/perceptron.webp",
      "title": "The Mark I Perceptron's camera eye, facing a letter C, 1960",
      "author": "US Navy (National Museum of the U.S. Navy, 330-PSA-80-60, USN 710739)",
      "licence": "Public domain",
      "rights": "https://commons.wikimedia.org/wiki/Template:PD-USNavy",
      "url": "https://commons.wikimedia.org/wiki/File:330-PSA-80-60_(USN_710739)_(20897323365).jpg"
    },
    "caption": "The Mark I Perceptron, 1960",
    "alt": "A technician adjusts the camera of the Mark I, which faces a large letter C."
  },
  {
    "id": "samuel-checkers",
    "date": "1959-07",
    "title": "Learning by playing",
    "line": "Arthur Samuel let his checkers program play both sides of the board. It got better than he was.",
    "story": "At IBM, Samuel tried giving his program a memory for positions it had seen before. But what if the pieces never landed that way again?\nHe also let it revise how it scored a board. When a promising move turned out badly a few turns later, the program could change how much weight it gave each feature of the position. Samuel put “machine learning” in the title of his paper.",
    "sources": [
      {
        "label": "Arthur Samuel · Some Studies in Machine Learning Using the Game of Checkers",
        "url": "https://www.cs.virginia.edu/~evans/greatworks/samuel1959.pdf"
      },
      {
        "label": "IBM · The games that helped AI evolve",
        "url": "https://www.ibm.com/history/early-games"
      }
    ],
    "caption": "A jump in checkers",
    "alt": "An illustrated checkerboard shows one piece jumping over an opposing piece to capture it."
  },
  {
    "id": "nearest-neighbour",
    "date": "1967-01",
    "title": "The nearest neighbour",
    "line": "Should the new point be a circle or a cross? Give it the same label as its closest neighbour.",
    "story": "In 1951, Evelyn Fix and Joseph Hodges studied how to classify a point by letting several neighbours vote. Thomas Cover and Peter Hart wondered how much worse you’d do if you asked just one.\nThey worked out a limit. Under the conditions in their paper, as the number of examples grows without bound, the error rate settles at no more than twice the best possible rate.",
    "sources": [
      {
        "label": "Cover and Hart · Nearest Neighbor Pattern Classification",
        "url": "https://isl.stanford.edu/~cover/papers/transIT/0021cove.pdf"
      },
      {
        "label": "Fix and Hodges · Discriminatory Analysis",
        "url": "https://cs.nyu.edu/home/people/in_memoriam/roweis/csc2515-2006/readings/fix_hodges_51.pdf"
      }
    ],
    "caption": "Which mark is closest?",
    "alt": "A new point takes the label of the closest dot in a scatter of circles and crosses."
  },
  {
    "id": "jelinek-speech",
    "date": "1976-04",
    "title": "Recognising speech",
    "line": "“Ice cream” and “I scream” sound much the same. Put “a scoop of” in front and the odds change.",
    "story": "People seldom pause between words. Frederick Jelinek’s team at IBM weighed whole sentences, asking how well each one fitted the sounds and how likely anyone was to say it.\nFor English, John Cocke suggested a shortcut. Count how often a word follows the previous two in print. The team then had to allow for perfectly good phrases that had never turned up in their sample.",
    "sources": [
      {
        "label": "Frederick Jelinek · Continuous Speech Recognition by Statistical Methods",
        "url": "https://research.ibm.com/publications/continuous-speech-recognition-by-statistical-methods"
      },
      {
        "label": "Frederick Jelinek · The Dawn of Statistical ASR and MT",
        "url": "https://aclanthology.org/www.mt-archive.info/CL-2009-Jelinek.pdf"
      }
    ],
    "caption": "One sound, two readings",
    "alt": "A stylised sound wave is split two ways, into “ice cream” and “I scream”."
  },
  {
    "id": "backprop",
    "date": "1986-10-09",
    "title": "Backpropagation",
    "line": "Colin had two aunts. Could a neural network name them both?",
    "story": "Margaret and Jennifer. They’re in one of the two family trees that David Rumelhart, Geoffrey Hinton and Ronald Williams taught their network.\nEach time it gave a wrong answer, the researchers worked backwards through the layers to calculate how much each connection affected the error. After training, one of the cells inside the network distinguished the generations. Nobody had given it a list of who belonged to which one.",
    "sources": [
      {
        "label": "Rumelhart, Hinton and Williams · Learning representations by back-propagating errors",
        "url": "https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf"
      }
    ],
    "caption": "An error travels backwards",
    "alt": "A highlighted path points backwards through the layers of a neural network, from its output towards its inputs."
  },
  {
    "id": "lenet",
    "date": "1989-12",
    "title": "Reading the mail",
    "line": "Yann LeCun’s team taught a network to read individual digits cut from handwritten ZIP codes.",
    "story": "The digits came from envelopes that passed through Buffalo, New York. Each digit fitted into a square just 16 pixels across.\nAt Bell Labs, LeCun’s team used backpropagation to teach a network to spot a small shape in different parts of that square. Kunihiko Fukushima had tried a similar design in Japan in 1980 with his Neocognitron. After 7,291 practice digits, the researchers tried 2,007 fresh ones. The network misread 102.",
    "sources": [
      {
        "label": "LeCun and colleagues · Backpropagation Applied to Handwritten Zip Code Recognition",
        "url": "https://henriquetmaia.github.io/pdf/papers/lecun1989.pdf"
      },
      {
        "label": "Kunihiko Fukushima · Neocognitron",
        "url": "https://www.cs.princeton.edu/courses/archive/spring08/cos598B/Readings/Fukushima1980.pdf"
      }
    ],
    "caption": "One digit, 16 pixels across",
    "alt": "An envelope stamped Buffalo, New York, and a magnified grid showing a handwritten digit."
  },
  {
    "id": "svm",
    "date": "1995-09",
    "title": "Support vector machines",
    "line": "Some handwritten fours look like nines. Insisting on getting every one right can make the next envelope harder to read.",
    "story": "Plot the fours and nines as dots on a page. One stray four can force the dividing line right up against a row of nines.\nCorinna Cortes and Vladimir Vapnik let their classifier pay a penalty for that four if it gained enough room on either side of the line. That room is the margin. The points that pin the line in place are the support vectors.",
    "sources": [
      {
        "label": "Corinna Cortes and Vladimir Vapnik · Support-Vector Networks",
        "url": "https://homepages.math.uic.edu/~lreyzin/papers/cortes95.pdf"
      }
    ],
    "caption": "A margin with one exception",
    "alt": "A line separates circles from squares. One square inside the dotted margin is ringed in black."
  },
  {
    "id": "lstm",
    "date": "1997-11-15",
    "title": "A longer memory",
    "line": "In a series of puzzles, an LSTM network could hold on to a clue for more than a thousand steps.",
    "story": "Sepp Hochreiter and Jürgen Schmidhuber called their design long short-term memory. Gates in each memory cell learnt when to let information in and when to read it out.\nYears later, Google’s voice search team had to teach an LSTM to hurry up. It had discovered it could identify a sound more accurately by listening for another 300 milliseconds.",
    "sources": [
      {
        "label": "Hochreiter and Schmidhuber · Long Short-Term Memory",
        "url": "https://people.idsia.ch/~juergen/lstm1997-2024head.pdf"
      },
      {
        "label": "Google Research · Voice search in 2015",
        "url": "https://research.google/blog/google-voice-search-faster-and-more-accurate/"
      }
    ],
    "caption": "A memory cell and its gates",
    "alt": "A looping pathway holds a signal between an input gate and an output gate."
  },
  {
    "id": "amazon-item-to-item",
    "date": "1998",
    "title": "Customers also bought",
    "line": "By the time you put a book in your basket, Amazon already had a list of titles to suggest.",
    "story": "Looking for readers who shared your taste meant sifting through millions of shopping histories while you waited. Amazon did the sums in advance. For each title, it worked out which other books the same people tended to buy.\nGreg Linden, Brent Smith and Jeremy York described the method in 2003, years after Amazon started using it.",
    "sources": [
      {
        "label": "Brent Smith and Greg Linden · Two Decades of Recommender Systems at Amazon.com",
        "url": "https://cdn.amazon.science/76/9e/7eac89c14a838746e91dde0a5e9f/two-decades-of-recommender-systems-at-amazon.pdf"
      },
      {
        "label": "Amazon Science · The history of Amazon’s recommendation algorithm",
        "url": "https://www.amazon.science/the-history-of-amazons-recommendation-algorithm"
      }
    ],
    "caption": "Books bought together",
    "alt": "An illustration of three books connected by arcs representing purchases in common."
  },
  {
    "id": "darpa-grand-challenge",
    "date": "2005-10-08",
    "title": "Stanley takes the wheel",
    "line": "No vehicle finished DARPA’s first driverless race. A year later five did, led by Stanford’s Stanley.",
    "story": "The colour of a desert road can change along the way. Stanley, a Volkswagen with lasers on its roof, learnt what colour to look for as it drove. The lasers picked out a patch of safe ground close by. The camera could then look much further ahead for ground of a similar colour. Stanley covered 132 miles of the Mojave Desert in just under seven hours.",
    "sources": [
      {
        "label": "Thrun and colleagues · Stanley, the robot that won the DARPA Grand Challenge",
        "url": "https://cs.stanford.edu/people/dstavens/jfr06/thrun_etal_jfr06.pdf"
      },
      {
        "label": "Stanford Racing Team · Winning the DARPA Grand Challenge with an AI Robot",
        "url": "https://cs.stanford.edu/people/dstavens/aaai06/montemerlo_etal_aaai06.pdf"
      }
    ],
    "photo": {
      "file": "lane/media/darpa-grand-challenge.webp",
      "title": "Stanley and the Stanford team with the $2M prize, October 2005",
      "author": "DARPA",
      "licence": "Public domain",
      "rights": "https://commons.wikimedia.org/wiki/Template:PD-USGov",
      "url": "https://commons.wikimedia.org/wiki/File:DARPAGrandChallenge2005-StanleyAward.jpg",
      "note": "Car detail, shown in monochrome."
    },
    "caption": "Stanley, Mojave Desert, 2005",
    "alt": "Stanford’s Volkswagen, with cameras and sensors on its roof."
  },
  {
    "id": "imagenet",
    "date": "2009-06",
    "title": "ImageNet",
    "line": "Fei-Fei Li’s team sorted 3.2 million pictures into 5,247 categories. Dogs alone accounted for 147.",
    "story": "Is this a Burmese cat? In the ImageNet paper, six people agreed about one photograph and split three to three on another.\nJia Deng and his colleagues paid people to check batches of pictures from the web. They soon learnt to budget for more votes on “Burmese cat” than on “cat”.",
    "sources": [
      {
        "label": "Jia Deng and colleagues · ImageNet",
        "url": "https://cs.stanford.edu/groups/vision/documents/ImageNet_CVPR2009.pdf"
      }
    ],
    "photo": {
      "file": "lane/media/imagenet.webp",
      "title": "Fei-Fei Li, who led ImageNet, speaking in Geneva in June 2017",
      "author": "ITU Pictures",
      "licence": "CC BY 2.0",
      "rights": "https://creativecommons.org/licenses/by/2.0/",
      "url": "https://commons.wikimedia.org/wiki/File:Fei-Fei_Li_at_AI_for_Good_2017.jpg",
      "note": "Cropped and shown in monochrome."
    },
    "caption": "Fei-Fei Li, Geneva, 2017",
    "alt": "Fei-Fei Li at a lectern beside a grid of shapes, one outlined in red."
  },
  {
    "id": "alexnet",
    "date": "2012-10-13",
    "title": "AlexNet",
    "line": "Each team got five guesses per photo. Toronto missed 15.3% of the time. The runners-up missed 26.2%.",
    "story": "Alex Krizhevsky, Ilya Sutskever and Geoffrey Hinton split a neural network across two graphics cards. Training it on 1.2 million pictures took five or six days. For the ImageNet competition, the Toronto team combined the predictions of seven networks to draw up its shortlist of five labels for each photograph.",
    "sources": [
      {
        "label": "Krizhevsky, Sutskever and Hinton · ImageNet Classification with Deep Convolutional Neural Networks",
        "url": "https://papers.neurips.cc/paper_files/paper/2012/file/c399862d3b9d6b76c8436e924a68c45b-Paper.pdf"
      },
      {
        "label": "Olga Russakovsky and colleagues · ImageNet Large Scale Visual Recognition Challenge",
        "url": "https://arxiv.org/abs/1409.0575"
      }
    ],
    "photo": {
      "file": "lane/media/alexnet.webp",
      "title": "A GeForce GTX 580 of the type used to train AlexNet",
      "author": "TheStriker",
      "licence": "CC BY-SA 4.0",
      "rights": "https://creativecommons.org/licenses/by-sa/4.0/",
      "url": "https://commons.wikimedia.org/wiki/File:EVGAGeforceGTX580.jpg",
      "note": "The card is isolated and shown twice in monochrome. This adaptation shares the original licence."
    },
    "caption": "Two GeForce GTX 580 graphics cards",
    "alt": "Two matching graphics cards, each with a large circular fan, stacked diagonally."
  },
  {
    "id": "gans",
    "date": "2014-06-10",
    "title": "GANs learn to draw",
    "line": "One network drew imitation handwriting. A second tried to pick the fakes out of a pile of real digits.",
    "story": "Ian Goodfellow and his colleagues trained the two together. As the judge got better at spotting fakes, its verdicts helped the generator make better ones. The researchers called the pair a generative adversarial network, or GAN.\nThere’s a handy check for copying in the paper. Beside a selection of generated images, the authors printed the closest matches they could find in the training set.",
    "sources": [
      {
        "label": "Ian Goodfellow and colleagues · Generative Adversarial Networks",
        "url": "https://arxiv.org/abs/1406.2661"
      }
    ],
    "caption": "A generator and its critic",
    "alt": "A generator draws imitation digits. The critic sees samples and sends feedback to the generator."
  },
  {
    "id": "alphago",
    "date": "2016-03-10",
    "title": "AlphaGo’s move 37",
    "line": "AlphaGo beat Lee Sedol 4–1. In game two, a move that looked like a mistake made sense a hundred moves later.",
    "story": "DeepMind’s team started AlphaGo on thousands of games played by human experts. Then the program played against itself, using the results to improve its play. That’s reinforcement learning. Its neural networks helped it choose which moves to explore and judge who was ahead.\nIn Seoul, the surprise in game two was AlphaGo’s move 37. In game four it was Lee’s turn. His 78th move helped him win the one game AlphaGo lost.",
    "sources": [
      {
        "label": "David Silver and colleagues · Mastering the game of Go with deep neural networks and tree search",
        "url": "https://www.nature.com/articles/nature16961"
      },
      {
        "label": "Google DeepMind · AlphaGo and the Seoul match",
        "url": "https://deepmind.google/research/alphago/"
      },
      {
        "label": "Demis Hassabis · Ten years after move 37",
        "url": "https://deepmind.google/blog/10-years-of-alphago/"
      },
      {
        "label": "British Go Association · Game two and the match record",
        "url": "https://www.britgo.org/alphago-leesedol"
      },
      {
        "label": "British Go Association · Download the game record (SGF)",
        "url": "https://www.britgo.org/files/2016/deepmind/alphago-leesedol2.sgf"
      }
    ],
    "photo": {
      "file": "lane/media/alphago.webp",
      "title": "Lee Sedol in May 2016, two months after the AlphaGo match",
      "author": "LG Electronics (LGEPR on Flickr)",
      "licence": "CC BY 2.0",
      "rights": "https://creativecommons.org/licenses/by/2.0/",
      "url": "https://commons.wikimedia.org/wiki/File:LG전자,_이세돌_9단과_함께_학생들의_꿈_그린다.jpg",
      "note": "Cropped and shown in monochrome."
    },
    "caption": "Game two, move 37 · Lee Sedol, May 2016",
    "alt": "The board after move 37, with AlphaGo’s black stone marked at P10, beside a portrait of Lee Sedol two months after the match."
  },
  {
    "id": "transformer",
    "date": "2017-06-12",
    "title": "The Transformer",
    "line": "In “The river rose over the bank”, the word that gives away the meaning of “bank” is four places back.",
    "story": "In 2014, Dzmitry Bahdanau, Kyunghyun Cho and Yoshua Bengio gave a translation program a way to look back at the original sentence as it wrote each word.\nAshish Vaswani and seven co-authors put a version of that idea to work inside a single sentence. With self-attention, “bank” could draw directly on “river”. The Transformer could make those connections for many words at once during training.",
    "sources": [
      {
        "label": "Ashish Vaswani and colleagues · Attention Is All You Need",
        "url": "https://arxiv.org/abs/1706.03762"
      },
      {
        "label": "Bahdanau, Cho and Bengio · Neural Machine Translation by Jointly Learning to Align and Translate",
        "url": "https://arxiv.org/abs/1409.0473"
      },
      {
        "label": "Google Research · How the Transformer works",
        "url": "https://research.google/blog/transformer-a-novel-neural-network-architecture-for-language-understanding/"
      }
    ],
    "caption": "How “river” helps explain “bank”",
    "alt": "Attention arcs link the word “bank” to other words in a sentence, especially “river”."
  },
  {
    "id": "gender-shades",
    "date": "2018-02",
    "title": "Gender Shades",
    "line": "IBM’s software got 12.1% of gender labels wrong overall. For darker-skinned women it missed 34.7%.",
    "story": "Joy Buolamwini and Timnit Gebru collected portraits of 1,270 members of parliament from six countries in Africa and Europe. Three companies sold software that labelled people in photographs male or female. The researchers tried all three.\nIBM’s error rate for lighter-skinned men was 0.3%. It was over a hundred times higher for darker-skinned women. All three companies updated their software within seven months. When Inioluwa Raji and Buolamwini ran the tests again, the gaps had narrowed.",
    "sources": [
      {
        "label": "Buolamwini and Gebru · Gender Shades, table 4",
        "url": "https://proceedings.mlr.press/v81/buolamwini18a/buolamwini18a.pdf#page=9"
      },
      {
        "label": "Raji and Buolamwini · Actionable Auditing",
        "url": "https://dspace.mit.edu/entities/publication/779028c1-e9bb-4ae5-b961-0f1a6a2fc537"
      }
    ],
    "caption": "IBM’s classification errors, 2018",
    "alt": "Gender classification error rates for IBM were 34.7% for darker-skinned women, 12% for darker-skinned men, 7.1% for lighter-skinned women and 0.3% for lighter-skinned men."
  },
  {
    "id": "gpt-3",
    "date": "2020-05-28",
    "title": "GPT-3 by example",
    "line": "Give GPT-3 a few English words beside their French translations. Leave a gap after “moon” and it could fill in “lune”.",
    "story": "The examples did the work of explaining the task. Swap the translations for a few anagrams and their solutions, and the same model could try unscrambling words.\nOpenAI’s researchers switched tasks this way without changing a single one of GPT-3’s 175 billion weights. To the model, the examples were just the beginning of a piece of text it had to finish.",
    "sources": [
      {
        "label": "Tom Brown and colleagues · Language Models are Few-Shot Learners",
        "url": "https://arxiv.org/abs/2005.14165"
      }
    ],
    "caption": "A few examples in a prompt",
    "alt": "English words and their French translations. The last pair reads moon and lune."
  },
  {
    "id": "alphafold2",
    "date": "2020-11-30",
    "title": "AlphaFold 2",
    "line": "Could AlphaFold predict the shape of a protein before the scientists who’d measured it published their results?",
    "story": "For a competition called CASP, scientists agreed to keep the protein structures they’d measured under wraps until the predictions came in. DeepMind’s AlphaFold 2 took the order of amino acids in a protein and predicted how the chain folded in three dimensions.\nIn most cases it came close to experimental accuracy. Two years later, DeepMind and the European Bioinformatics Institute made over 200 million predictions freely available.",
    "sources": [
      {
        "label": "John Jumper and colleagues · Highly accurate protein structure prediction with AlphaFold",
        "url": "https://www.nature.com/articles/s41586-021-03819-2"
      },
      {
        "label": "DeepMind · The 2020 CASP results",
        "url": "https://deepmind.google/blog/alphafold-a-solution-to-a-50-year-old-grand-challenge-in-biology/"
      },
      {
        "label": "EMBL-EBI · The 2022 database release",
        "url": "https://www.ebi.ac.uk/about/news/technology-and-innovation/alphafold-200-million/"
      },
      {
        "label": "Mihaly Varadi and colleagues · The AlphaFold Protein Structure Database",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC10767828/"
      }
    ],
    "caption": "AlphaFold’s prediction for human GDF15, 2021",
    "alt": "A folded ribbon of deep blue and turquoise loops with yellow and orange strands between them.",
    "photo": {
      "file": "lane/media/alphafold2.png",
      "title": "The model’s prediction for human GDF15, 22 July 2021. Colour indicates the model’s confidence.",
      "author": "AlphaFold DB · Google DeepMind and EMBL’s European Bioinformatics Institute (EMBL-EBI)",
      "licence": "CC BY 4.0 (data)",
      "rights": "https://creativecommons.org/licenses/by/4.0/",
      "url": "https://commons.wikimedia.org/wiki/File:GDF15_en_Homo_sapiens_(AlphaFold).png"
    }
  },
  {
    "id": "stable-diffusion",
    "date": "2022-08-22",
    "title": "Stable Diffusion",
    "line": "An astronaut on horseback was the sort of thing you could now ask your home computer to draw.",
    "story": "The astronaut and the horse started out as random noise. Guided by the words in a prompt, Stable Diffusion cleared away a little noise at a time. It did most of the work on a compressed version of the picture and turned the result into pixels at the end.\nThe researchers released their code and the trained model. If you had a good enough graphics card, you could run it yourself.",
    "sources": [
      {
        "label": "Stability AI · Stable Diffusion public release",
        "url": "https://stability.ai/news-updates/stable-diffusion-public-release"
      },
      {
        "label": "CompVis · Stable Diffusion v1.4 model card",
        "url": "https://huggingface.co/CompVis/stable-diffusion-v1-4"
      },
      {
        "label": "Robin Rombach and colleagues · High-Resolution Image Synthesis with Latent Diffusion Models",
        "url": "https://arxiv.org/abs/2112.10752"
      }
    ],
    "photo": {
      "file": "lane/media/stable-diffusion.webp",
      "title": "Stable Diffusion's 'astronaut riding a horse', made in August 2022",
      "author": "Asanagi (generated with Stable Diffusion)",
      "licence": "CC0 1.0",
      "rights": "https://creativecommons.org/publicdomain/zero/1.0/",
      "url": "https://commons.wikimedia.org/wiki/File:A_depiction_of_an_astronaut_riding_a_horse_2022-08-28.png",
      "note": "The left edge is overlaid with an illustration of noise."
    },
    "caption": "A Stable Diffusion image, August 2022",
    "alt": "An astronaut on horseback in an example produced by the diffusion model."
  },
  {
    "id": "chatgpt",
    "date": "2022-11-30",
    "title": "ChatGPT",
    "line": "OpenAI put a free chat box on the web. A million people tried it in five days.",
    "story": "Ask what a light-year is, then ask for the answer in kilometres. ChatGPT could follow the thread without another mention of light-years.\nTo teach it that give and take, human trainers wrote both halves of sample conversations. They also ranked possible replies. OpenAI used those preferences to fine-tune a GPT-3.5 model through reinforcement learning. The launch announcement warned that even a convincing answer could be wrong.",
    "sources": [
      {
        "label": "OpenAI · Introducing ChatGPT",
        "url": "https://openai.com/index/chatgpt/"
      },
      {
        "label": "OpenAI · Early adoption figures",
        "url": "https://openai.com/global-affairs/new-economic-analysis/"
      },
      {
        "label": "NASA · How far is a light-year?",
        "url": "https://science.nasa.gov/exoplanets/what-is-a-light-year/"
      }
    ],
    "caption": "A follow-up question",
    "alt": "An example conversation. Asked what a light-year is, a chatbot defines it, then gives the distance in kilometres when asked."
  },
  {
    "id": "o1",
    "date": "2024-09-12",
    "title": "Time to think",
    "line": "On a 15-question maths exam, GPT-4o averaged fewer than two correct answers. OpenAI’s o1 averaged eleven.",
    "story": "OpenAI used reinforcement learning to teach o1 to spot mistakes and try another approach. On hard problems, the longer it spent working on an answer, the more often it got it right.\nThe scores here come from the American Invitational Mathematics Examination. Each model got one try per question. OpenAI tested a research version of o1 and let the public try an earlier version that September.",
    "sources": [
      {
        "label": "OpenAI · Learning to reason with LLMs",
        "url": "https://openai.com/index/learning-to-reason-with-llms/"
      }
    ],
    "caption": "Average score on the 2024 AIME",
    "alt": "Of 15 possible marks, GPT-4o averaged 1.8 and the research version of o1 averaged 11.1, with one answer per question."
  },
  {
    "id": "nobel-2024",
    "date": "2024-10-09",
    "title": "A Nobel for AlphaFold",
    "line": "John Jumper had just told his wife, “Well, not this year.” Then he got a call from Sweden.",
    "story": "The Nobel committee reached Demis Hassabis through his wife. She was at work and ignored the first few calls on Microsoft Teams.\nHassabis and Jumper, both at Google DeepMind, shared half the Nobel Prize in Chemistry for predicting protein structures. David Baker won the other half for tackling the problem backwards. He started with a shape and worked out which string of amino acids would fold into it.",
    "sources": [
      {
        "label": "Royal Swedish Academy of Sciences · The 2024 Nobel Prize in Chemistry",
        "url": "https://www.kva.se/en/news/the-nobel-prize-in-chemistry-2024/"
      },
      {
        "label": "Google DeepMind · The award for AlphaFold",
        "url": "https://deepmind.google/blog/demis-hassabis-john-jumper-awarded-nobel-prize-in-chemistry/"
      },
      {
        "label": "Hassabis and Jumper on the calls from Stockholm · Sky News",
        "url": "https://news.sky.com/story/british-nobel-prize-winners-on-moment-they-were-told-they-had-won-13231080"
      }
    ],
    "photo": {
      "file": "lane/media/nobel-2024.webp",
      "title": "Demis Hassabis and John Jumper at the Nobel press conference in Stockholm, 7 December 2024.",
      "author": "Jennifer 8. Lee",
      "licence": "CC BY-SA 4.0",
      "rights": "https://creativecommons.org/licenses/by-sa/4.0/",
      "url": "https://commons.wikimedia.org/wiki/File:Demis_Hassabis_and_John_Jumper_at_2024_Nobel_Prize_Conference_3.jpg",
      "note": "The timeline shows a detail in monochrome. The adaptation is under the same licence."
    },
    "caption": "Hassabis and Jumper, December 2024",
    "alt": "Demis Hassabis speaks into a microphone while John Jumper listens beside him at the Nobel press conference."
  },
  {
    "id": "deepseek-r1",
    "date": "2025-01-20",
    "title": "DeepSeek-R1",
    "line": "Aider spent $5.42 running R1 through 225 coding exercises. The same test cost $186.50 with OpenAI’s o1.",
    "story": "Four days after R1 came out, Aider published the scores alongside the API bills. R1 solved 56.9% of the exercises. OpenAI’s o1, with its reasoning effort set to high, solved 61.7%.\nDeepSeek charged $2.19 for a million output tokens. To generate one token, a small piece of text, R1 picked a few specialist networks to do the work. Only 37 billion of its 671 billion parameters were active for that token.\nDeepSeek later put the computing cost of teaching R1 to reason at $294,000. That estimate excluded earlier experiments and the training of the underlying model, DeepSeek-V3-Base.",
    "sources": [
      {
        "label": "DeepSeek · Launch prices, 20 January 2025",
        "url": "https://api-docs.deepseek.com/news/news250120/"
      },
      {
        "label": "Aider · Scores and total cost for each model",
        "url": "https://aider.chat/2025/01/24/r1-sonnet.html#results"
      },
      {
        "label": "Aider · How the 225 exercises were chosen",
        "url": "https://aider.chat/2024/12/21/polyglot.html#the-polyglot-benchmark"
      },
      {
        "label": "DeepSeek · R1 model sizes and active parameters",
        "url": "https://github.com/deepseek-ai/DeepSeek-R1#3-model-downloads"
      },
      {
        "label": "DeepSeek · How the base model chooses its experts",
        "url": "https://arxiv.org/html/2412.19437v1"
      },
      {
        "label": "DeepSeek · Post-training costs, table 7",
        "url": "https://arxiv.org/pdf/2501.12948v2#page=37"
      }
    ],
    "caption": "Aider’s coding test, 24 January 2025",
    "alt": "A receipt comparing two runs of Aider’s coding test. DeepSeek-R1 solved 56.9% for $5.42. OpenAI’s o1 at high reasoning effort solved 61.7% for $186.50."
  },
  {
    "id": "claude-code",
    "date": "2025-02-24",
    "title": "Coding agents",
    "line": "Claude Code could edit a program and run the tests. NASA engineers put it to work planning drives on Mars.",
    "story": "Tell Claude Code about a bug and it could search your project, edit the files and run your tests. If a test failed, it could read the error and try again. Princeton’s SWE-agent had tried much the same thing on GitHub a year earlier.\nIn December, engineers at NASA’s Jet Propulsion Laboratory asked Claude Code to help plot a route for Perseverance. They tried it in a simulator on Earth and made a few corrections. On Mars the rover covered 456 metres in two drives.",
    "sources": [
      {
        "label": "Anthropic · The Claude Code research preview",
        "url": "https://www.anthropic.com/news/claude-3-7-sonnet"
      },
      {
        "label": "John Yang and colleagues · SWE-agent",
        "url": "https://arxiv.org/abs/2405.15793"
      },
      {
        "label": "NASA · Perseverance’s two drives on Mars",
        "url": "https://www.nasa.gov/centers-and-facilities/jpl/nasas-perseverance-rover-completes-first-ai-planned-drive-on-mars/"
      },
      {
        "label": "Anthropic · Planning the route with JPL",
        "url": "https://www.anthropic.com/features/claude-on-mars"
      }
    ],
    "caption": "Perseverance’s tracks on Mars, December 2025",
    "alt": "Tracks and a rover’s shadow on the rocky surface of Mars, photographed on the second drive day.",
    "photo": {
      "file": "lane/media/perseverance.webp",
      "title": "Perseverance’s rear camera on 10 December 2025, the day of the second drive. Sol 1709.",
      "author": "Courtesy NASA/JPL-Caltech",
      "licence": "NASA media guidelines",
      "rights": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      "url": "https://mars.nasa.gov/mars2020/multimedia/raw-images/RLF_1709_0818666194_440ECM_N0825380RHAZ02420_01_295J"
    }
  },
  {
    "id": "ns-forced-blowup",
    "date": "2026-09-08",
    "title": "Navier–Stokes blowup",
    "line": "In OpenAI’s proof, a fluid starts at rest. A smooth force sets it spinning. Its speed grows without limit.",
    "story": "As the vortex spins faster, its centre gets thinner. The fastest part shrinks so much that the total energy stays finite, even as the speed grows beyond any limit in a finite time. Mathematicians call this blowup.\nOpenAI’s agents found the example in the Navier–Stokes equations for a fluid in three dimensions. Zhen Lei and Xiao Ren posted a shorter proof in November. Both proofs need an outside force. A separate claim about flow without one still lacks the data needed for a full check.",
    "sources": [
      {
        "label": "OpenAI · A vortex in the Navier–Stokes equations",
        "url": "https://openai.com/index/navier-stokes-solution/"
      },
      {
        "label": "OpenAI · The formal proof in Lean",
        "url": "https://github.com/openai/NavierStokesAndEuler"
      },
      {
        "label": "Zhen Lei and Xiao Ren · A shorter proof with smooth forcing",
        "url": "https://arxiv.org/abs/2611.41379"
      },
      {
        "label": "Alpöge and Buckmaster · The separate unforced claim and its verification status",
        "url": "https://github.com/tristanbuckmaster/navier-stokes"
      }
    ],
    "caption": "A vortex stretches as it tightens",
    "alt": "A sketch of a vortex. Loops of fluid wind closer to the axis as they stretch along it."
  },
  {
    "id": "riemann-alpoge",
    "date": "2026-11-20",
    "title": "Riemann’s 167‑year riddle",
    "line": "Levent Alpöge and Claude found a proof of the Riemann hypothesis. It ran to 17 million lines of code.",
    "story": "One exception would have proved Riemann wrong. In 1859 he predicted that every nontrivial zero of his zeta function lies on one vertical line. Their positions tell us how far the count of prime numbers can stray from its expected value. The first ten trillion had all lined up.\n“Claude far outpaced me near the finish line,” Alpöge wrote. On 21 November the Lean and Mathlib teams certified the proof. Explaining it to people was harder. Michael Rubinstein’s December outline still relies on the computer-checked proof for three central theorems.",
    "sources": [
      {
        "label": "Clay Mathematics Institute · The Riemann hypothesis",
        "url": "https://www.claymath.org/millennium/riemann-hypothesis/"
      },
      {
        "label": "Levent Alpöge · The announcement",
        "url": "https://alpo.ge/remark.pdf"
      },
      {
        "label": "Lean FRO and Mathlib · Verification of the Riemann hypothesis",
        "url": "https://leanprover-community.github.io/blog/posts/riemann-hypothesis/"
      },
      {
        "label": "Clay Mathematics Institute · Update of 4 December 2026",
        "url": "https://www.claymath.org/news/millennium-prize-problems-update/"
      },
      {
        "label": "Michael Rubinstein · An outline and a guide, revised 11 December",
        "url": "https://www.math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/"
      }
    ],
    "photo": {
      "file": "lane/media/riemann-alpoge.webp",
      "title": "The first page of Riemann's 1859 paper on counting primes",
      "author": "Bernhard Riemann, Monatsberichte der Berliner Akademie (1859)",
      "licence": "Public domain",
      "rights": "https://creativecommons.org/publicdomain/mark/1.0/",
      "url": "https://commons.wikimedia.org/wiki/File:RiemannPrim1859.djvu"
    },
    "caption": "Riemann’s paper on primes, 1859",
    "alt": "The first page of Riemann’s printed paper, with a row of prime numbers alongside it."
  },
  {
    "id": "crypto-weakness",
    "date": "2026-12-05",
    "title": "A cryptography warning",
    "line": "OpenAI and Anthropic found weaknesses in internet cryptography while testing unreleased AI models.",
    "story": "The teams made their discoveries independently and alerted the US government. They said the weaknesses lay in the underlying maths and posed no immediate threat to the public. They didn’t name the affected systems. On 8 December, Anthropic barred people from using Claude to develop new attacks on widely used cryptography.\nThe findings left the newer US standards for post-quantum cryptography untouched. Both labs had expected their own switch to those standards to take several more years. They now plan to finish by mid-2027.",
    "sources": [
      {
        "label": "OpenAI and Anthropic · Joint statement, 5 December",
        "url": "https://openai.com/index/joint-statement-recent-advances-cryptography/"
      },
      {
        "label": "Anthropic · The joint statement",
        "url": "https://www.anthropic.com/news/joint-statement-cryptography"
      },
      {
        "label": "NIST · Assessment of the new research, 3 December",
        "url": "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security"
      },
      {
        "label": "Anthropic · Policy update, 8 December",
        "url": "https://claude.com/changelog/cyber-safeguards-cryptanalysis"
      }
    ],
    "caption": "The joint warning, 5 December 2026",
    "alt": "An illustration of a sealed envelope and a padlock in front of a dated statement from OpenAI and Anthropic."
  }
];
